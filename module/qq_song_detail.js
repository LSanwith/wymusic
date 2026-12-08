// QQ 音乐 · 歌曲详情
//
//   GET /qq/song/detail?songmid=0039MnYb0qxYhV
const qq = require('../plugins/qqMusic.js')

module.exports = async (query) => {
  const songmid = String(query.songmid || query.mid || '').trim()
  if (!songmid) {
    return { status: 400, body: { code: 400, msg: 'songmid 必填' } }
  }
  try {
    const song = await qq.detail(songmid)
    if (!song) {
      return { status: 404, body: { code: 404, msg: '没有这首歌：' + songmid } }
    }
    return {
      status: 200,
      body: {
        code: 200,
        song: {
          ...song,
          lyric: '/qq/lyric?songmid=' + song.songmid,
          url: '/qq/song/url?songmid=' + song.songmid,
        },
      },
    }
  } catch (e) {
    return {
      status: 502,
      body: { code: 502, msg: 'QQ 详情失败：' + (e.message || e) },
    }
  }
}
