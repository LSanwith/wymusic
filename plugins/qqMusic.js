// QQ 音乐接口客户端
//
// 只封装本项目用到的几个上游：
//   - 搜索：c.y.qq.com/soso/fcgi-bin/search_for_qq_cp（手机端 UA 才返回数据）
//   - 详情：u.y.qq.com/cgi-bin/musicu.fcg  music.pf_song_detail_svr
//   - 歌词：c.y.qq.com/lyric/fcgi-bin/fcg_query_lyric_new.fcg
//   - 播放：u.y.qq.com/cgi-bin/musicu.fcg  vkey.GetVkeyServer
//
// 播放链接需要登录态：没配 QQ_MUSIC_COOKIE 时，腾讯会给匿名请求返回
// 104003（无版权/需要登录），这时我们明确回一句「需要配置 Cookie」，
// 而不是假装成功。Cookie 配好后 VIP 账号能拿到的音质也跟着账号走。
const axios = require('axios')

const UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) ' +
  'AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148'

const CACHE_MS = 5 * 60 * 1000
const cache = new Map()

function cacheGet(key) {
  const hit = cache.get(key)
  if (!hit) return null
  if (Date.now() - hit.at > CACHE_MS) {
    cache.delete(key)
    return null
  }
  return hit.data
}

function cacheSet(key, data) {
  // 简单上限，避免长期运行把内存吃满
  if (cache.size > 800) cache.clear()
  cache.set(key, { at: Date.now(), data })
}

function cookie() {
  return String(process.env.QQ_MUSIC_COOKIE || '').trim()
}

function headers(referer) {
  const h = {
    'User-Agent': UA,
    Referer: referer || 'https://y.qq.com/',
    Accept: 'application/json, text/plain, */*',
  }
  if (cookie()) h.Cookie = cookie()
  return h
}

/** musicu 网关：POST { comm, req_1: {module, method, param} } */
async function musicu(module, method, param, extra) {
  const body = {
    comm: { uin: 0, format: 'json', ct: 24, cv: 0 },
    req_1: { module, method, param },
  }
  if (extra) Object.assign(body, extra)
  const res = await axios.post('https://u.y.qq.com/cgi-bin/musicu.fcg', body, {
    headers: { ...headers(), 'Content-Type': 'application/json' },
    timeout: 15000,
  })
  const r = res.data && res.data.req_1
  if (!r) throw new Error('上游没有返回 req_1')
  if (r.code && r.code !== 0) throw new Error('上游返回 code=' + r.code)
  return r.data
}

/** 搜索歌曲 */
async function search(keywords, options) {
  const opts = options || {}
  const key = `s:${keywords}:${opts.page || 1}:${opts.limit || 20}`
  const hit = cacheGet(key)
  if (hit) return hit

  const res = await axios.get(
    'https://c.y.qq.com/soso/fcgi-bin/search_for_qq_cp',
    {
      params: {
        g_tk: 5381,
        uin: 0,
        format: 'json',
        inCharset: 'utf-8',
        outCharset: 'utf-8',
        notice: 0,
        platform: 'h5',
        needNewCode: 1,
        w: keywords,
        zhidaqu: 1,
        catZhida: 1,
        t: 0,
        flag_qc: 0,
        p: opts.page || 1,
        n: Math.min(Math.max(opts.limit || 20, 1), 50),
        remoteplace: 'txt.mqq.all',
      },
      headers: headers(),
      timeout: 15000,
    },
  )
  const data = (res.data && res.data.data && res.data.data.song) || {}
  const songs = (data.list || []).map((s) => ({
    songmid: s.songmid,
    name: s.songname,
    singers: (s.singer || []).map((x) => x.name).filter(Boolean),
    album: s.albumname || '',
    albumMid: s.albummid || '',
    duration: s.interval || 0,
    // 有版权/可试听信息，上游不给就按 null
    pay: s.pay && s.pay.pay_play ? true : false,
  }))
  const out = { total: data.totalnum || songs.length, songs }
  cacheSet(key, out)
  return out
}

/** 歌曲详情 */
async function detail(songmid) {
  const key = `d:${songmid}`
  const hit = cacheGet(key)
  if (hit) return hit
  const data = await musicu('music.pf_song_detail_svr', 'get_song_detail', {
    song_mid: songmid,
  })
  const t = data && data.track_info
  if (!t) return null
  const out = {
    songmid: t.mid,
    name: t.name,
    singers: (t.singer || []).map((x) => x.name).filter(Boolean),
    album: (t.album && t.album.name) || '',
    albumMid: (t.album && t.album.mid) || '',
    duration: t.interval || 0,
  }
  cacheSet(key, out)
  return out
}

/** 歌词（LRC 原文 + 翻译） */
async function lyric(songmid) {
  const key = `l:${songmid}`
  const hit = cacheGet(key)
  if (hit) return hit
  const res = await axios.get(
    'https://c.y.qq.com/lyric/fcgi-bin/fcg_query_lyric_new.fcg',
    {
      params: { songmid, format: 'json', nobase64: 1, g_tk: 5381 },
      headers: headers('https://y.qq.com/portal/player.html'),
      timeout: 15000,
    },
  )
  const d = res.data || {}
  const out = {
    songmid,
    lyric: d.lyric || '',
    trans: d.trans || '',
  }
  cacheSet(key, out)
  return out
}

/**
 * 播放链接。
 * 返回 { url, quality } 或 { url: null, reason }。
 * 没配 Cookie 时腾讯一律 104003，这里直接给明确原因。
 */
async function songUrl(songmid, quality) {
  const key = `u:${songmid}:${quality || '128'}`
  const hit = cacheGet(key)
  if (hit) return hit

  const q = String(quality || '128')
  const prefix = { 128: 'C400', 320: 'M500', flac: 'F000' }[q] || 'C400'
  const ext = prefix === 'F000' ? '.flac' : prefix === 'M500' ? '.mp3' : '.m4a'

  let data
  try {
    data = await musicu('vkey.GetVkeyServer', 'CgiGetVkey', {
      guid: '10000',
      songmid: [songmid],
      songtype: [0],
      uin: cookie() ? '0' : '0',
      loginflag: 1,
      platform: '20',
      filename: [prefix + songmid + ext],
    })
  } catch (e) {
    return { url: null, reason: '上游失败：' + (e.message || e) }
  }

  const info = (data && data.midurlinfo && data.midurlinfo[0]) || {}
  const sip = (data && data.sip && data.sip[0]) || ''
  if (!info.purl) {
    const needLogin = info.result === 104003
    return {
      url: null,
      reason: needLogin
        ? cookie()
          ? '这首歌需要 VIP 或已下架（104003）'
          : '播放链接需要登录态：在服务端配置 QQ_MUSIC_COOKIE（QQ 音乐网页版 Cookie）'
        : '拿不到播放地址（result=' + info.result + '）',
      result: info.result,
    }
  }
  const out = { url: sip + info.purl, quality: q, size: info.filesize || null }
  cacheSet(key, out)
  return out
}

module.exports = { search, detail, lyric, songUrl, hasCookie: () => !!cookie() }
