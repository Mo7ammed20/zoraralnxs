// Append PATCH handler to existing shorten route
// This file augments app/api/shorten/route.ts
// Add this export alongside existing GET/POST/DELETE in route.ts

import { NextRequest, NextResponse } from 'next/server'
import { getServerSession } from 'next-auth'
import { authConfig } from '@/lib/auth'
import { prisma } from '@/lib/prisma'

export async function PATCH(req: NextRequest) {
  try {
    const session = await getServerSession(authConfig)
    if (!session?.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const { id, isActive } = await req.json()
    if (!id) return NextResponse.json({ error: 'Link ID required' }, { status: 400 })

    const link = await prisma.link.findFirst({
      where: { id, userId: session.user.id },
    })
    if (!link) return NextResponse.json({ error: 'Link not found' }, { status: 404 })

    const updated = await prisma.link.update({
      where: { id },
      data: { isActive },
    })

    return NextResponse.json({ success: true, link: updated })
  } catch (err) {
    console.error('[LINK_PATCH]', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
