import { auth } from '@/lib/auth'
import { NextRequest, NextResponse } from 'next/server'


import { prisma } from '@/lib/prisma'

export async function GET(req: NextRequest) {
  try {
    const session = await auth()
    if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const { searchParams } = new URL(req.url)
    const linkId = searchParams.get('linkId')
    const period = parseInt(searchParams.get('period') || '30', 10)

    const since = new Date()
    since.setDate(since.getDate() - period)

    const whereClause = {
      createdAt: { gte: since },
      ...(linkId
        ? { linkId }
        : {
            link: {
              userId: session.user.id,
            },
          }),
    }

    const [totalClicks, uniqueIPs, topCountries, topBrowsers, topDevices, topSources] =
      await Promise.all([
        prisma.click.count({ where: whereClause }),

        prisma.click.groupBy({
          by: ['ip'],
          where: whereClause,
          _count: true,
        }).then(r => r.length),

        prisma.click.groupBy({
          by: ['country'],
          where: whereClause,
          _count: { country: true },
          orderBy: { _count: { country: 'desc' } },
          take: 10,
        }),

        prisma.click.groupBy({
          by: ['browser'],
          where: whereClause,
          _count: { browser: true },
          orderBy: { _count: { browser: 'desc' } },
          take: 8,
        }),

        prisma.click.groupBy({
          by: ['device'],
          where: whereClause,
          _count: { device: true },
          orderBy: { _count: { device: 'desc' } },
          take: 5,
        }),

        prisma.click.groupBy({
          by: ['referer'],
          where: whereClause,
          _count: { referer: true },
          orderBy: { _count: { referer: 'desc' } },
          take: 8,
        }),
      ])

    return NextResponse.json({
      totalClicks,
      uniqueVisitors: uniqueIPs,
      countries: topCountries.map(c => ({ name: c.country || 'Unknown', clicks: c._count.country })),
      browsers: topBrowsers.map(b => ({ name: b.browser || 'Unknown', clicks: b._count.browser })),
      devices: topDevices.map(d => ({ name: d.device || 'Unknown', clicks: d._count.device })),
      sources: topSources.map(s => ({
        name: s.referer
          ? (() => { try { return new URL(s.referer).hostname } catch { return s.referer } })()
          : 'Direct',
        clicks: s._count.referer,
      })),
    })
  } catch (err) {
    console.error('[ANALYTICS_SUMMARY]', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
