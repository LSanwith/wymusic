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
  const key = String(process.env.QQ_API_KEY || '').trim()
  if (key && String(query.key || '') !== key) {
    return {
      status: 401,
      body: {
        code: 401,
        msg: '这个接口需要口令：/qq/song/url?songmid=…&key=…',
      },
    }
  }

  const songmid = String(query.songmid || query.mid || '').trim()
  if (!songmid) {
    return { status: 400, body: { code: 400, msg: 'songmid 必填' } }
  }
  const quality = String(query.quality || '128').toLowerCase()
  if (!['128', '320', 'flac'].includes(quality)) {
    return {
      status: 400,
      body: { code: 400, msg: 'quality 只支持 128 / 320 / flac' },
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
      body: { code: 200, songmid, ...r },
    }
  } catch (e) {
    return {
      status: 502,
      body: { code: 502, msg: 'QQ 取链接失败：' + (e.message || e) },
    }
  }
}
