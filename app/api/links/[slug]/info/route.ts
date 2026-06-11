import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { cacheGetOrSet } from '@/lib/redis'

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params

    const linkData = await cacheGetOrSet(
      `link:info:${slug}`,
      async () => {
        const link = await prisma.link.findUnique({
          where: { slug },
          select: {
            id: true,
            slug: true,
            url: true,
            title: true,
            isActive: true,
            hasPassword: true,
            expiresAt: true,
            userId: true,
          },
        })
        if (!link) return null

        // Get active ads for each step
        const ads = await prisma.ad.findMany({
          where: { isActive: true },
          select: { id: true, placement: true, code: true, type: true },
        })

        const step1Ad = ads.find(a => a.placement === 'STEP_1')
        const step2Ad = ads.find(a => a.placement === 'STEP_2')
        const step3Ad = ads.find(a => a.placement === 'STEP_3')

        // Get ad timer setting
        const timerSetting = await prisma.setting.findUnique({ where: { key: 'default_ad_timer' } })
        const adTimer = parseInt(timerSetting?.value || '30', 10)

        return { link, ads: { step1: step1Ad, step2: step2Ad, step3: step3Ad }, adTimer }
      },
      60 // cache for 60 seconds
    )

    if (!linkData) {
      return NextResponse.json({ error: 'Link not found' }, { status: 404 })
    }

    const { link } = linkData

    // Validate link status
    if (!link.isActive) {
      return NextResponse.json({ error: 'Link is disabled' }, { status: 410 })
    }

    if (link.expiresAt && new Date(link.expiresAt) < new Date()) {
      return NextResponse.json({ error: 'Link has expired' }, { status: 410 })
    }

    return NextResponse.json(linkData)
  } catch (err) {
    console.error('[LINK_INFO]', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
