// QQ 音乐 · 歌曲详情
//
//   GET /qq/song/detail?songmid=0039MnYb0qxYhV
const qq = require('../plugins/qqMusic.js')

// 这些接口是公开只读数据，允许 Vercel CDN 缓存，重复访问不再回源
const EDGE_HEADERS = {
  'Cache-Control': 'public, max-age=0, s-maxage=60, stale-while-revalidate=300',
}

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
      headers: EDGE_HEADERS,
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
