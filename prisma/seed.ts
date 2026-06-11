import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'

const prisma = new PrismaClient()

async function main() {
  console.log('🌱 Seeding database...')

  // Create admin user
  const adminPassword = await bcrypt.hash(process.env.ADMIN_PASSWORD || 'Admin123!', 12)
  const admin = await prisma.user.upsert({
    where: { email: process.env.ADMIN_EMAIL || 'admin@neonlink.io' },
    update: {},
    create: {
      email: process.env.ADMIN_EMAIL || 'admin@neonlink.io',
      name: 'Admin',
      password: adminPassword,
      role: 'ADMIN',
      plan: 'BUSINESS',
      emailVerified: new Date(),
      status: 'ACTIVE',
    },
  })
  console.log(`✅ Admin user: ${admin.email}`)

  // Default site settings
  const settings: { key: string; value: string }[] = [
    { key: 'site_name', value: 'NeonLink' },
    { key: 'site_tagline', value: 'Premium URL Shortener' },
    { key: 'site_url', value: process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000' },
    { key: 'allow_registration', value: 'true' },
    { key: 'require_email_verification', value: 'false' },
    { key: 'maintenance_mode', value: 'false' },
    { key: 'ads_enabled', value: 'true' },
    { key: 'default_ad_timer', value: '30' },
    { key: 'max_links_free', value: '50' },
    { key: 'max_links_pro', value: '500' },
    { key: 'max_links_business', value: '-1' },
    { key: 'cpm_rate', value: '2.50' },
    { key: 'min_payout', value: '10.00' },
  ]

  for (const s of settings) {
    await prisma.setting.upsert({
      where: { key: s.key },
      update: { value: s.value },
      create: s,
    })
  }
  console.log(`✅ ${settings.length} settings seeded`)

  // Sample ads for each step
  const ads = [
    {
      name: 'Step 1 Banner Ad',
      type: 'BANNER',
      placement: 'STEP_1',
      code: '<div style="background:#1a1a2e;border:1px solid #00BFFF;border-radius:8px;padding:20px;text-align:center;color:#00BFFF;font-family:sans-serif"><p style="font-size:18px;font-weight:bold">🚀 Sample Ad - Step 1</p><p style="color:#aaa">Replace this with your real ad code</p></div>',
      isActive: true,
    },
    {
      name: 'Step 2 Banner Ad',
      type: 'BANNER',
      placement: 'STEP_2',
      code: '<div style="background:#1a1a2e;border:1px solid #8A2BE2;border-radius:8px;padding:20px;text-align:center;color:#8A2BE2;font-family:sans-serif"><p style="font-size:18px;font-weight:bold">🚀 Sample Ad - Step 2</p><p style="color:#aaa">Replace this with your real ad code</p></div>',
      isActive: true,
    },
    {
      name: 'Step 3 Banner Ad',
      type: 'BANNER',
      placement: 'STEP_3',
      code: '<div style="background:#1a1a2e;border:1px solid #00FF88;border-radius:8px;padding:20px;text-align:center;color:#00FF88;font-family:sans-serif"><p style="font-size:18px;font-weight:bold">🚀 Sample Ad - Step 3</p><p style="color:#aaa">Replace this with your real ad code</p></div>',
      isActive: true,
    },
  ]

  for (const ad of ads) {
    await prisma.ad.create({ data: ad as any })
  }
  console.log(`✅ ${ads.length} sample ads seeded`)

  console.log('\n🎉 Database seeded successfully!')
  console.log(`\nAdmin credentials:\n  Email: ${admin.email}\n  Password: ${process.env.ADMIN_PASSWORD || 'Admin123!'}`)
}

main()
  .catch((e) => {
    console.error('❌ Seeding failed:', e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
