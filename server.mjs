import http from 'node:http'
import fs from 'node:fs'
import { randomUUID, createHash, timingSafeEqual } from 'node:crypto'
if (!process.env.PLANNER_PASSWORD?.trim()) throw Error('Stel PLANNER_PASSWORD in via .env')
const digest = value => createHash('sha256').update(value).digest()
const password = digest(process.env.PLANNER_PASSWORD)
const sessions = new Map()
const streams = new Map()
function notify(heartbeat = false) {
    for (const [res, id] of streams) {
        if (!(sessions.get(id) > Date.now())) {
            streams.delete(res)
            res.end('event: expired\ndata: logout\n\n')
        } else if (!heartbeat || !res.writableNeedDrain) {
            res.write(heartbeat ? ': ping\n\n' : 'data: ' + board.version + '\n\n')
        }
    }
}
setInterval(() => notify(true), 15000).unref()
const failures = new Map()
const lifetime = 12 * 60 * 60
const cookie = '; Path=/; HttpOnly; SameSite=Lax' + (process.env.COOKIE_SECURE === 'false' ? '' : '; Secure')
setInterval(() => {
    for (const [id, end] of sessions) if (end <= Date.now()) sessions.delete(id)
    for (const [ip, entry] of failures) if (entry.end <= Date.now()) failures.delete(ip)
}, 60000).unref()
const dir = process.env.DATA_DIR || 'data'
fs.mkdirSync(dir, { recursive: true })
const file = dir + '/board.json'
let board = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '')) : {
    version: randomUUID(),
    people: [
        ['Xandor', [['#112 · US-65 · !138', 'Playlists', 0, 2, 'Reviewuitwerking controleren']]],
        ['Koert', [['#124 · US-31 · !135', 'Video and playlist tabs', 1, 7], ['Chore', 'Update OpenMAUI', 3, 0], ['#132 · US-77 · !139', 'Open video editor from upload wizard', 1, 7]]],
        ['Milan', [['#102 · US-55 · !140', 'Channel statistics', 2, 7]]],
        ['Sander', [['#84 · US-40 · !121', 'Edit own comments', 4, 0, 'Mergeconflicten oplossen + mergen'], ['#50 · US-20 · !137', 'DRAFT · Video search filters and sorting', 0, 7], ['#71 · US-54 · !142', 'Live chat moderation', 1, 7], ['#91 · US-72 · !143', 'Stream thumbnail', 1, 7]]],
        ['Max', []], ['Fedde', [['#48 · US-18 · !132', 'Search by title', 1, 7]]]
    ]
}
// Older boards stored DRAFT in the title and had no stable task IDs.
const tasksOf = people => people.flatMap(([, tasks]) => tasks)
for (const [name, tasks] of board.people) for (const task of tasks) {
    if (task[2] === 5) { task[2] = 0; task[7] = name; board.version = randomUUID() }
    task[4] ??= ''
    if (task[5] === undefined) {
        const title = task[1].replace(/^DRAFT\s*[·:-]\s*/i, '')
        task[5] = !!title && title !== task[1]
        if (task[5]) task[1] = title
    }
    if (!task[6]) { task[6] = randomUUID(); board.version = randomUUID() }
}
function checkDrafts(people) {
    const previous = new Map(tasksOf(board.people).map(task => [task[6], task]))
    for (const task of tasksOf(people)) {
        const id = task[6]
        if (id === null) { task[6] = randomUUID(); continue }
        const old = previous.get(id)
        if (!old) return false
        previous.delete(id)
        if (old[5] && [2, 3, 4].some(k => old[k] !== task[k])) return false
    }
    return true
}
const string = (s, n) => typeof s === 'string' && s.length <= n && !/[\r\n]/.test(s)
function valid(people) {
    return Array.isArray(people) && people.every(([name, tasks]) => string(name, 50) && name.trim() && Array.isArray(tasks) && tasks.every(([ref, title, status, mask, note, draft, , completedBy]) =>
        (completedBy == null || string(completedBy, 50) && completedBy.trim()) &&
        typeof draft === 'boolean' &&
        string(ref, 100) && string(title, 160) && title.trim() && [0, 1, 2, 3, 4].includes(status) && Number.isInteger(mask) && mask >= 0 && mask <= 7 && string(note, 120)))
}
const theme = fs.readFileSync('theme.html', 'utf8')
http.createServer(async (req, res) => {
    const send = (code, data = '') => { res.writeHead(code, { 'Cache-Control': 'no-store', 'Content-Type': typeof data === 'string' ? 'text/html; charset=utf-8' : 'application/json' }); res.end(typeof data === 'string' ? data : JSON.stringify(data)) }
    try {
        res.setHeader('X-Frame-Options', 'DENY')
        const id = req.headers.cookie?.match(/(?:^|;\s*)planner=([^;]+)/)?.[1]
        const loggedIn = sessions.get(id) > Date.now()
        if (req.url === '/' && req.method === 'GET') return send(200, fs.readFileSync(loggedIn ? 'index.html' : 'login.html', 'utf8').replace('<!--theme-->', theme))
        if (req.method !== 'GET' && (req.headers['content-type'] !== 'application/json' || req.headers['sec-fetch-site'] === 'cross-site')) return send(403)
        if (req.method === 'POST' && req.url === '/logout') {
            sessions.delete(id)
            notify(true)
            res.setHeader('Set-Cookie', 'planner=; Max-Age=0' + cookie)
            return send(204)
        }
        if (req.method === 'POST' && req.url === '/login') {
            let raw = ''
            req.setEncoding('utf8')
            for await (const part of req) { raw += part; if (raw.length > 4096) return send(413) }
            let input
            try { input = JSON.parse(raw) } catch { return send(400) }
            if (typeof input?.password !== 'string') return send(400)
            // Apache appends the connecting client to X-Forwarded-For.
            const ip = req.headers['x-forwarded-for']?.split(',').at(-1).trim() || req.socket.remoteAddress
            let attempt = failures.get(ip)
            if (!attempt || attempt.end <= Date.now()) attempt = { count: 0, end: Date.now() + 60000 }
            if (attempt.count >= 5) return send(429)
            if (!timingSafeEqual(password, digest(input.password))) {
                attempt.count++
                failures.set(ip, attempt)
                return send(401)
            }
            failures.delete(ip)
            sessions.delete(id)
            const token = randomUUID()
            sessions.set(token, Date.now() + lifetime * 1000)
            res.setHeader('Set-Cookie', 'planner=' + token + '; Max-Age=' + lifetime + cookie)
            return send(204)
        }
        if (!loggedIn) return send(401)
        if (req.url === '/events' && req.method === 'GET') {
            res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store, no-transform' })
            streams.set(res, id)
            res.on('close', () => streams.delete(res))
            res.write('data: ' + board.version + '\n\n')
            return
        }
        if (req.url !== '/board') return send(404)
        if (req.method === 'GET') return send(200, board)
        if (req.method !== 'PUT') return send(403)
        req.setEncoding('utf8')
        let body = ''
        for await (const part of req) { body += part; if (body.length > 500000) return send(413) }
        const { version, people } = JSON.parse(body)
        if (version !== board.version) return send(409)
        if (!valid(people)) return send(400)
        if (!checkDrafts(people)) return send(422)
        const next = { version: randomUUID(), people }
        fs.writeFileSync(file + '.tmp', JSON.stringify(next))
        fs.renameSync(file + '.tmp', file)
        board = next
        send(200, board)
        notify()
    } catch (e) { console.error(e); send(500) }
}).listen(Number(process.env.PORT || 8080), process.env.HOST || '127.0.0.1')
