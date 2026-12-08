// QQ 音乐接口客户端
//
// 只封装本项目用到的几个上游：
//   - 搜索：c.y.qq.com/soso/fcgi-bin/search_for_qq_cp（手机端 UA 才返回数据）
//   - 详情：u.y.qq.com/cgi-bin/musicu.fcg  music.pf_song_detail_svr
//   - 歌词：c.y.qq.com/lyric/fcgi-bin/fcg_query_lyric_new.fcg
//   - 播放：u.y.qq.com/cgi-bin/musicu.fcg  vkey.GetVkeyServer
//
// 播放链接需要登录态：没配 QQ_MUSIC_COOKIE 时腾讯一律返回 104003，
// 这时接口会明确回 needCookie，而不是假装成功。
//
// 搜索有多个上游，按顺序回退（不同出口 IP 能用的接口不一样，
// 比如 Vercel 的函数出口常常被 c.y.qq.com 拒，但 musicu 能过）。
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

function shapeSong(s) {
  return {
    songmid: s.songmid || s.mid,
    name: s.songname || s.name || s.title || '',
    singers: (s.singer || s.singers || [])
      .map((x) => (typeof x === 'string' ? x : x.name))
      .filter(Boolean),
    album:
      (typeof s.album === 'string' ? s.album : s.album && s.album.name) ||
      s.albumname ||
      '',
    albumMid: (s.album && s.album.mid) || s.albummid || s.albumMid || '',
    duration: s.interval || s.duration || 0,
    pay: !!(s.pay && s.pay.pay_play),
  }
}

/** 方案一：H5 搜索接口（匿名可用，最容易拿到分页和总数） */
async function searchH5(keywords, page, limit) {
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
        p: page,
        n: limit,
        remoteplace: 'txt.mqq.all',
      },
      headers: headers(),
      timeout: 15000,
    },
  )
  const data = (res.data && res.data.data && res.data.data.song) || {}
  return {
    total: data.totalnum || (data.list || []).length,
    songs: (data.list || []).map(shapeSong),
  }
}

/** 方案二：musicu 搜索（出口 IP 被 H5 接口拒时用它） */
async function searchMusicu(keywords, page, limit) {
  const data = await musicu(
    'music.search.SearchCgiService',
    'DoSearchForQQMusicDesktop',
    {
      num_per_page: limit,
      page_num: page,
      query: keywords,
      search_type: 0,
      grp: 1,
    },
  )
  const body = (data && data.body) || {}
  const list = (body.song && body.song.list) || []
  return {
    total: (body.song && body.song.totalnum) || list.length,
    songs: list.map(shapeSong),
  }
}

/** 方案三：搜索联想（结果少，但几乎不会被拦） */
async function searchSmartbox(keywords, page, limit) {
  const res = await axios.get(
    'https://c.y.qq.com/splcloud/fcgi-bin/smartbox_new.fcg',
    {
      params: { key: keywords, format: 'json', g_tk: 5381 },
      headers: headers(),
      timeout: 15000,
    },
  )
  const data = (res.data && res.data.data) || {}
  const list = (data.song && (data.song.itemlist || data.song.list)) || []
  const songs = list.slice(0, limit).map((s) =>
    shapeSong({
      songmid: s.mid || s.id,
      name: s.name,
      singers: String(s.singer || '')
        .split(/[&、/]/)
        .filter(Boolean),
      album: '',
      duration: 0,
    }),
  )
  return { total: songs.length, songs }
}

/** 搜索（带回退），返回 { total, songs, source } */
async function search(keywords, options) {
  const opts = options || {}
  const page = Math.max(Number(opts.page) || 1, 1)
  const limit = Math.min(Math.max(Number(opts.limit) || 20, 1), 50)
  const key = `s:${keywords}:${page}:${limit}`
  const hit = cacheGet(key)
  if (hit) return hit

  const errors = []
  const plans = [
    ['h5', () => searchH5(keywords, page, limit)],
    ['musicu', () => searchMusicu(keywords, page, limit)],
    ['smartbox', () => searchSmartbox(keywords, page, limit)],
  ]
  for (const [name, run] of plans) {
    try {
      const out = await run()
      if (out.songs.length) {
        const data = { ...out, source: name }
        cacheSet(key, data)
        return data
      }
      errors.push(name + ': 空结果')
    } catch (e) {
      errors.push(name + ': ' + (e.message || e))
    }
  }
  throw new Error('所有搜索上游都失败（' + errors.join('；') + '）')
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
    mediaMid: (t.file && t.file.media_mid) || '',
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
  const out = { songmid, lyric: d.lyric || '', trans: d.trans || '' }
  cacheSet(key, out)
  return out
}

/**
 * 播放链接。
 * 返回 { url, quality } 或 { url: null, reason }。
 */
const QUALITY_ORDER = ['flac', '320', '128']
const QUALITY_INFO = {
  128: { prefix: 'C400', ext: '.m4a', label: '128k' },
  320: { prefix: 'M500', ext: '.mp3', label: '320k' },
  flac: { prefix: 'F000', ext: '.flac', label: '无损' },
}

/**
 * 播放链接。
 * quality 是「想要的音质」，拿不到时自动往下退（flac → 320 → 128），
 * 返回里带上实际拿到的音质和是否降级过。
 */
async function songUrl(songmid, quality) {
  const want = QUALITY_INFO[quality] ? quality : '128'
  const key = `u:${songmid}:${want}`
  const hit = cacheGet(key)
  if (hit) return hit

  let mediaMid = ''
  try {
    const d = await detail(songmid)
    mediaMid = (d && d.mediaMid) || ''
  } catch {
    /* 拿不到详情就退回 songmid 试一把 */
  }
  const fileMid = mediaMid || songmid

  // 从想要的音质开始，按 flac → 320 → 128 往下试
  const from = QUALITY_ORDER.indexOf(want)
  const candidates = QUALITY_ORDER.slice(from === -1 ? 2 : from)

  const tried = []
  for (const q of candidates) {
    const info = QUALITY_INFO[q]
    let data
    try {
      data = await musicu('vkey.GetVkeyServer', 'CgiGetVkey', {
        guid: '10000',
        songmid: [songmid],
        songtype: [0],
        uin: '0',
        loginflag: 1,
        platform: '20',
        filename: [info.prefix + fileMid + info.ext],
      })
    } catch (e) {
      tried.push(q + ': ' + (e.message || e))
      continue
    }
    const item = (data && data.midurlinfo && data.midurlinfo[0]) || {}
    if (item.purl) {
      const sip = (data.sip && data.sip[0]) || ''
      const out = {
        url: sip + item.purl,
        quality: q,
        qualityLabel: info.label,
        fallback: q !== want,
        size: item.filesize || null,
      }
      cacheSet(key, out)
      return out
    }
    tried.push(q + ': result ' + item.result)
  }

  const needLogin = tried.some((t) => t.includes('104003'))
  return {
    url: null,
    reason: needLogin
      ? cookie()
        ? '这首歌需要 VIP 或已下架（104003）'
        : '播放链接需要登录态：在服务端配置 QQ_MUSIC_COOKIE（QQ 音乐网页版 Cookie）'
      : '拿不到播放地址（' + tried.join('；') + '）',
    tried,
  }
}

module.exports = { search, detail, lyric, songUrl, hasCookie: () => !!cookie() }
