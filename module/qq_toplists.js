// QQ 音乐 · 榜单列表
//
//   GET /qq/toplists
const qq = require('../plugins/qqMusic.js')

module.exports = async () => {
  try {
    const list = await qq.toplists()
    return {
      status: 200,
      body: {
        code: 200,
        toplists: list.map((t) => ({
          ...t,
          api: '/qq/toplist?id=' + t.id,
        })),
      },
    }
  } catch (e) {
    return {
      status: 502,
      body: { code: 502, msg: 'QQ 榜单列表失败：' + (e.message || e) },
    }
  }
}
