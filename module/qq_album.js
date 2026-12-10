// QQ 音乐 · 专辑（信息 + 曲目）
//
//   GET /qq/album?albummid=000MkMni19ClKG
const qq = require('../plugins/qqMusic.js')

module.exports = async (query) => {
  const albummid = String(query.albummid || query.id || '').trim()
  if (!albummid) {
    return { status: 400, body: { code: 400, msg: 'albummid 必填' } }
  }
  try {
    const album = await qq.album(albummid)
    return { status: 200, body: { code: 200, album } }
  } catch (e) {
    return {
      status: 502,
      body: { code: 502, msg: 'QQ 专辑失败：' + (e.message || e) },
    }
  }
}
