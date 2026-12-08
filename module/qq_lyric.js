// QQ 音乐 · 歌词
//
//   GET /qq/lyric?songmid=0039MnYb0qxYhV
const qq = require('../plugins/qqMusic.js')

module.exports = async (query) => {
  const songmid = String(query.songmid || query.mid || '').trim()
  if (!songmid) {
    return { status: 400, body: { code: 400, msg: 'songmid 必填' } }
  }
  try {
    const data = await qq.lyric(songmid)
    return {
      status: 200,
      body: {
        code: 200,
        songmid,
        lyric: data.lyric,
        trans: data.trans,
        // 和网易云接口对齐：多数客户端只读 lrc.lyric
        lrc: { lyric: data.lyric },
        tlyric: { lyric: data.trans },
      },
    }
  } catch (e) {
    return {
      status: 502,
      body: { code: 502, msg: 'QQ 歌词失败：' + (e.message || e) },
    }
  }
}
