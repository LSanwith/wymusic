// QQ 音乐 · 歌词
//
//   GET /qq/lyric?songmid=0039MnYb0qxYhV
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
    const data = await qq.lyric(songmid)
    return {
      status: 200,
      headers: EDGE_HEADERS,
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
