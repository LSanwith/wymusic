// QQ 音乐 · 配置状态
//
//   GET /qq/status
// 页面用它显示「播放链接需要 Cookie」的提示。
const qq = require('../plugins/qqMusic.js')

module.exports = async () => {
  return {
    status: 200,
    body: {
      code: 200,
      hasCookie: qq.hasCookie(),
      note: qq.hasCookie()
        ? '已配置 Cookie，可以取播放链接（VIP 音质跟账号走）'
        : '未配置 QQ_MUSIC_COOKIE：搜索/歌词/详情可用，播放链接取不到',
    },
  }
}
