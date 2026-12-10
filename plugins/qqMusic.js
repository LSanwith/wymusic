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

/** 探一下地址是不是真能下（腾讯会给不合格的音质返 purl，但文件 404） */
async function probeUrl(url) {
  const info = await probeInfo(url)
  return info.ok
}

/** 探地址顺便拿文件大小（Content-Range 里的总长度） */
async function probeInfo(url) {
  try {
    const res = await axios.get(url, {
      headers: { Range: 'bytes=0-1', 'User-Agent': UA },
      timeout: 8000,
      validateStatus: null,
      responseType: 'arraybuffer',
    })
    const ok = res.status === 200 || res.status === 206
    const cr = String(res.headers['content-range'] || '')
    const total = Number(cr.split('/')[1] || res.headers['content-length'] || 0)
    return { ok, size: total || null }
  } catch {
    return { ok: false, size: null }
  }
}

// 试探用：常见/传闻的 QQ 文件前缀，一次请求全试一遍
const PROBE_PREFIXES = [
  ['RS02', '.flac', '臻品母带'],
  ['RS01', '.flac', 'Hi-Res 24bit'],
  ['AI00', '.flac', '母带 24bit/192kHz'],
  ['Q000', '.flac', 'Q000'],
  ['F000', '.flac', '无损 flac'],
  ['A000', '.ape', 'APE'],
  ['M800', '.mp3', 'M800'],
  ['M500', '.mp3', '320k'],
  ['O600', '.ogg', 'O600'],
  ['C400', '.m4a', '128k'],
]

/**
 * 把某个 songmid 的所有候选音质都试一遍，返回哪些真能下。
 * 注意：filename 数组只能和 songmid 数组一一对应，多个文件名配一个 songmid 会让
 * 腾讯直接返回 101404，所以这里一个前缀发一次请求。
 */
async function probeQualities(songmid) {
  let mediaMid = ''
  try {
    const d = await detail(songmid)
    mediaMid = (d && d.mediaMid) || ''
  } catch {
    /* 用 songmid 兜底 */
  }
  const fileMid = mediaMid || songmid
  const out = []
  for (const [prefix, ext, label] of PROBE_PREFIXES) {
    let item = {}
    let sip = ''
    try {
      const data = await musicu('vkey.GetVkeyServer', 'CgiGetVkey', {
        guid: '10000',
        songmid: [songmid],
        songtype: [0],
        uin: '0',
        loginflag: 1,
        platform: '20',
        filename: [prefix + fileMid + ext],
      })
      item = (data && data.midurlinfo && data.midurlinfo[0]) || {}
      sip = (data && data.sip && data.sip[0]) || ''
    } catch (e) {
      out.push({
        prefix,
        label,
        error: e.message || String(e),
        playable: false,
      })
      continue
    }
    let playable = false
    let size = null
    if (item.purl) {
      const info = await probeInfo(sip + item.purl)
      playable = info.ok
      size = info.size
    }
    out.push({
      prefix,
      label,
      result: item.result,
      hasPurl: !!item.purl,
      playable,
      size,
    })
  }
  return { songmid, mediaMid: fileMid, items: out }
}

/**
 * 播放链接。
 * 返回 { url, quality } 或 { url: null, reason }。
 */
// 音质从高到低。前缀是 QQ 的文件名前缀，账号没权限时会拿不到 purl，
// 所以 quality=best 就是按这个顺序一路试到底，返回能拿到的最高那档。
const QUALITY_ORDER = ['ai00', 'master', 'hires', 'flac', 'ape', '320', '128']
const QUALITY_INFO = {
  // AI00 是账号实测能拿到最大体积的那档（269 秒的歌 178MB），先试它
  ai00: { prefix: 'AI00', ext: '.flac', label: '母带 24bit/192kHz' },
  master: { prefix: 'RS02', ext: '.flac', label: '臻品母带' },
  hires: { prefix: 'RS01', ext: '.flac', label: 'Hi-Res 24bit' },
  flac: { prefix: 'F000', ext: '.flac', label: '无损 flac' },
  ape: { prefix: 'A000', ext: '.ape', label: 'APE 无损' },
  320: { prefix: 'M500', ext: '.mp3', label: '320k' },
  128: { prefix: 'C400', ext: '.m4a', label: '128k' },
}

/**
 * 播放链接。
 * quality 是「想要的音质」，拿不到时自动往下退（flac → 320 → 128），
 * 返回里带上实际拿到的音质和是否降级过。
 */
async function songUrl(songmid, quality) {
  const want =
    quality === 'best'
      ? QUALITY_ORDER[0]
      : QUALITY_INFO[quality]
        ? quality
        : '128'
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

  // 从想要的音质开始一路往下试（best 就从最高档开始）
  const from = QUALITY_ORDER.indexOf(want)
  const candidates = QUALITY_ORDER.slice(
    from === -1 ? QUALITY_ORDER.length - 1 : from,
  )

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
    const sip0 = (data && data.sip && data.sip[0]) || ''
    if (item.purl) {
      // 高音质（尤其母带/Hi-Res）没权限时也返回 purl，但文件是 404，
      // 这里先探一下，探不通就继续往下退。
      const ok = await probeUrl(sip0 + item.purl)
      if (!ok) {
        tried.push(q + ': 地址 404（账号没这档音质）')
        continue
      }
      const sip = sip0
      const out = {
        url: sip + item.purl,
        quality: q,
        qualityLabel: info.label,
        fallback: q !== want,
        tried: tried.concat(q),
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

/** 通用 musicu 调用（自定义 module/method/param） */
async function musicuRaw(module, method, param) {
  const body = {
    comm: { uin: 0, format: 'json', ct: 24, cv: 0 },
    req_1: { module, method, param },
  }
  const res = await axios.post('https://u.y.qq.com/cgi-bin/musicu.fcg', body, {
    headers: { ...headers(), 'Content-Type': 'application/json' },
    timeout: 15000,
  })
  const r = res.data && res.data.req_1
  if (!r) throw new Error('上游没有返回 req_1')
  if (r.code && r.code !== 0) throw new Error('上游返回 code=' + r.code)
  return r.data || {}
}

function shapeTrack(t) {
  return {
    songmid: t.mid || t.songmid,
    name: t.name || t.title,
    singers: (t.singer || []).map((x) => x.name).filter(Boolean),
    album: (t.album && t.album.name) || '',
    albumMid: (t.album && t.album.mid) || '',
    duration: t.interval || 0,
    pay: !!(t.pay && (t.pay.pay_play || t.pay.payplay)),
  }
}

/** 专辑详情（信息 + 曲目，两个 musicu 模块） */
async function album(albumMid) {
  const key = `al:${albumMid}`
  const hit = cacheGet(key)
  if (hit) return hit

  const [info, list] = await Promise.all([
    musicuRaw('music.musichallAlbum.AlbumInfoServer', 'GetAlbumDetail', {
      albumMid,
    }),
    musicuRaw('music.musichallAlbum.AlbumSongList', 'GetAlbumSongList', {
      albumMid,
      begin: 0,
      num: 50,
      order: 1,
    }).catch(() => ({})),
  ])

  const basic = info.basicInfo || {}
  const singerWrap = info.singer || {}
  const out = {
    albumMid: basic.albumMid || albumMid,
    name: basic.albumName || '',
    transName: basic.tranName || '',
    singers: (singerWrap.singerList || []).map((x) => x.name).filter(Boolean),
    cover:
      basic.pic ||
      'https://y.gtimg.cn/music/photo_new/T002R300x300M000' +
        (basic.albumMid || albumMid) +
        '.jpg',
    publishDate: basic.publishDate || '',
    desc: basic.desc || '',
    company: info.company || '',
    genre: basic.genre || '',
    total: Number(basic.recordNum || list.totalNum || 0),
    songs: (list.songList || []).map((it) => shapeTrack(it.songInfo || it)),
  }
  cacheSet(key, out)
  return out
}

/** 歌手信息（热门歌用搜索兜底） */
async function singerInfo(singerMid) {
  const key = `sg:${singerMid}`
  const hit = cacheGet(key)
  if (hit) return hit
  const data = await musicuRaw(
    'music.musichallSinger.SingerInfoInter',
    'GetSingerDetail',
    { singer_mids: [singerMid] },
  )
  const one = (data.singer_list || [])[0] || {}
  const basic = one.basic_info || {}
  const out = {
    singerMid: basic.singer_mid || singerMid,
    name: basic.name || '',
    cover: basic.pic || '',
    area: (one.ex_info && one.ex_info.country) || '',
    birthday: (one.ex_info && one.ex_info.birthday) || '',
    desc: basic.desc || '',
    songCount: basic.song_count || 0,
    albumCount: basic.album_count || 0,
    songs: [],
  }
  // 歌手热门歌：GetSingerSongList 已经不能用了，用「歌手名 + 搜索」兜底
  if (out.name) {
    try {
      const s = await search(out.name, { limit: 20 })
      out.songs = s.songs
    } catch {
      /* 兜底失败就不给歌单 */
    }
  }
  cacheSet(key, out)
  return out
}

/** 歌单详情（cdlist 老接口） */
async function playlist(disstid) {
  const key = `pl:${disstid}`
  const hit = cacheGet(key)
  if (hit) return hit
  const res = await axios.get(
    'https://c.y.qq.com/qzone/fcg-bin/fcg_ucc_getcdinfo_byids_cp.fcg',
    {
      params: { type: 1, utf8: 1, disstid, loginUin: 0, format: 'json' },
      headers: headers('https://y.qq.com/n/ryqq/playlist'),
      timeout: 15000,
      transformResponse: [(d) => d],
    },
  )
  let data = res.data
  if (typeof data === 'string') {
    try {
      data = JSON.parse(data)
    } catch {
      throw new Error('上游返回的不是 JSON')
    }
  }
  const cd = (data && data.cdlist && data.cdlist[0]) || null
  if (!cd) return null
  const out = {
    id: String(cd.disstid || disstid),
    name: cd.dissname || '',
    cover: cd.logo || '',
    desc: cd.desc || '',
    author: (cd.creator && cd.creator.name) || '',
    playCount: cd.visitnum || 0,
    songCount: cd.songnum || (cd.songlist || []).length,
    songs: (cd.songlist || []).map((it) => shapeTrack(it.songInfo || it)),
  }
  cacheSet(key, out)
  return out
}

/** 榜单列表 */
async function toplists() {
  const key = 'tl:all'
  const hit = cacheGet(key)
  if (hit) return hit
  const data = await musicuRaw('musicToplist.ToplistInfoServer', 'GetAll', {
    offset: 0,
    num: 30,
  })
  const groups = data.group || []
  const out = []
  for (const g of groups) {
    for (const t of g.toplist || []) {
      out.push({
        id: t.topId,
        name: t.title,
        cover: t.frontPicUrl || t.headPicUrl || '',
        info: t.intro || '',
        updateTime: t.updateTime || '',
      })
    }
  }
  cacheSet(key, out)
  return out
}

/** 榜单内容 */
async function toplist(topId, options) {
  const opts = options || {}
  const page = Math.max(Number(opts.page) || 1, 1)
  const limit = Math.min(Math.max(Number(opts.limit) || 30, 1), 100)
  const key = `tl:${topId}:${page}:${limit}`
  const hit = cacheGet(key)
  if (hit) return hit

  const today = new Date()
  const dateStr =
    today.getFullYear() +
    '-' +
    String(today.getMonth() + 1).padStart(2, '0') +
    '-' +
    String(today.getDate()).padStart(2, '0')

  const attempt = async (period) => {
    const body = {
      comm: { uin: 0, format: 'json', ct: 24, cv: 0 },
      detail: {
        module: 'musicToplist.ToplistInfoServer',
        method: 'GetDetail',
        param: {
          topId: Number(topId),
          offset: (page - 1) * limit,
          num: limit,
          period,
        },
      },
    }
    const res = await axios.post(
      'https://u.y.qq.com/cgi-bin/musicu.fcg',
      body,
      {
        headers: { ...headers(), 'Content-Type': 'application/json' },
        timeout: 15000,
      },
    )
    const r = res.data && res.data.detail
    if (!r || (r.code && r.code !== 0)) {
      throw new Error('上游返回 code=' + (r && r.code))
    }
    return r.data || {}
  }

  let data = await attempt(dateStr)
  const realPeriod = (data.data && data.data.period) || ''
  if (realPeriod && realPeriod !== dateStr) data = await attempt(realPeriod)

  const info = (data.data && data.data.data) || {}
  const songs = (data.songInfoList || []).map((it) =>
    shapeTrack(it.songInfo || it),
  )
  let name = info.title || ''
  if (!name) {
    // 有些榜单（比如 4 流行指数）详情里没有标题，从榜单列表补
    try {
      const all = await toplists()
      const hit = all.find((t) => String(t.id) === String(topId))
      if (hit) name = hit.name
    } catch {
      /* 补不上就算了 */
    }
  }

  const out = {
    id: String(topId),
    name,
    info: info.intro || '',
    period: realPeriod || dateStr,
    total: Number(info.totalNum || songs.length),
    songs,
  }
  cacheSet(key, out)
  return out
}

module.exports = {
  search,
  detail,
  lyric,
  songUrl,
  album,
  singerInfo,
  playlist,
  toplists,
  toplist,
  probeQualities,
  hasCookie: () => !!cookie(),
}
