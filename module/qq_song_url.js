// QQ 音乐 · 播放链接
//
//   GET /qq/song/url?songmid=0039MnYb0qxYhV&quality=128|320|flac
//
// 注意：腾讯对匿名请求一律返回 104003，需要服务端配置 QQ_MUSIC_COOKIE
// （QQ 音乐网页版的 Cookie，含 uin / qqmusic_key）才有播放地址。
const qq = require('../plugins/qqMusic.js')

module.exports = async (query) => {
  // 播放链接等于「用我的账号额度换地址」，配置了 QQ_API_KEY 就必须带口令，
  // 否则 API 一公开，谁都能刷。
  // 口令优先从 Cookie 读（qq_key），这样地址栏和日志里都不会出现它；
  // 命令行调试才用 ?key=。
  const key = String(process.env.QQ_API_KEY || '').trim()
  const given =
    (query.cookie && String(query.cookie.qq_key || '')) ||
    String(query.key || '')
  if (key && given !== key) {
    return {
      status: 401,
      body: {
        code: 401,
        msg: '这个接口需要口令：页面上填一次（存在本机 Cookie）即可',
      },
    }
  }

  const songmid = String(query.songmid || query.mid || '').trim()
  if (!songmid) {
    return { status: 400, body: { code: 400, msg: 'songmid 必填' } }
  }
  const quality = String(query.quality || 'best').toLowerCase()
  const allow = [
    'best',
    'ai00',
    'master',
    'hires',
    'flac',
    'ape',
    '320',
    '128',
    'all',
  ]
  if (!allow.includes(quality)) {
    return {
      status: 400,
      body: { code: 400, msg: 'quality 只支持 ' + allow.join(' / ') },
    }
  }
  // quality=all：把这个 songmid 的所有候选音质全试一遍，看账号到底能到哪档
  if (quality === 'all') {
    try {
      const probe = await qq.probeQualities(songmid)
      return { status: 200, body: { code: 200, ...probe } }
    } catch (e) {
      return {
        status: 502,
        body: { code: 502, msg: '探测失败：' + (e.message || e) },
      }
    }
  }

  try {
    const r = await qq.songUrl(songmid, quality)
    if (!r.url) {
      return {
        status: 404,
        body: {
          code: 404,
          songmid,
          url: null,
          needCookie: !qq.hasCookie(),
          msg: r.reason,
          hint: qq.hasCookie()
            ? '可以换个 songmid 或降一档音质再试'
            : '在服务端环境变量里配置 QQ_MUSIC_COOKIE（浏览器登录 y.qq.com 后复制 Cookie）',
        },
      }
    }
    return {
      status: 200,
      body: {
        code: 200,
        songmid,
        quality: r.quality,
        qualityLabel: r.qualityLabel,
        fallback: r.fallback,
        ...r,
      },
    }
  } catch (e) {
    return {
      status: 502,
      body: { code: 502, msg: 'QQ 取链接失败：' + (e.message || e) },
    }
  }
}
