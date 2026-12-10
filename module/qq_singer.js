// QQ 音乐 · 歌手（信息 + 热门歌）
//
//   GET /qq/singer?singerMid=0025NhlN2yWrP4&limit=20
const qq = require('../plugins/qqMusic.js')

module.exports = async (query) => {
  const mid = String(query.singerMid || query.mid || query.id || '').trim()
  if (!mid) {
    return { status: 400, body: { code: 400, msg: 'singerMid 必填' } }
  }
  try {
    const singer = await qq.singerInfo(mid)
    if (!singer.name) {
      return { status: 404, body: { code: 404, msg: '没有这个歌手：' + mid } }
    }
    return { status: 200, body: { code: 200, singer } }
  } catch (e) {
    return {
      status: 502,
      body: { code: 502, msg: 'QQ 歌手失败：' + (e.message || e) },
    }
  }
}
