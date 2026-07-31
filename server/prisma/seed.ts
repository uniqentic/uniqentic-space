import 'dotenv/config';
import { PrismaClient, UserRole, MailboxStatus, SecurityType, AuthType, InvStatus } from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Seeding database...');

  // ─── Organization ────────────────────────────────────
  const org = await prisma.organization.upsert({
    where: { slug: 'uniqentic-inc' },
    update: {},
    create: {
      name: 'Uniqentic Inc.',
      slug: 'uniqentic-inc',
      plan: 'enterprise',
    },
  });
  console.log(`   Organization: ${org.name}`);

  // ─── Owner User ──────────────────────────────────────
  const passwordHash = await bcrypt.hash('demo1234', 12);
  const owner = await prisma.user.upsert({
    where: { email: 'alex@uniqentic.com' },
    update: {},
    create: {
      email: 'alex@uniqentic.com',
      name: 'Alex Morgan',
      passwordHash,
      role: UserRole.OWNER,
      orgId: org.id,
      emailVerified: true,
    },
  });
  console.log(`   Owner: ${owner.name}`);

  // ─── Team Members ────────────────────────────────────
  const members = [
    { email: 'sarah@uniqentic.com', name: 'Sarah Chen', role: UserRole.ADMIN },
    { email: 'mike@uniqentic.com', name: 'Mike Torres', role: UserRole.MEMBER },
    { email: 'priya@clientcorp.io', name: 'Priya Sharma', role: UserRole.MEMBER },
    { email: 'jordan@uniqentic.com', name: 'Jordan Blake', role: UserRole.VIEWER },
  ];

  for (const m of members) {
    const hash = await bcrypt.hash('demo1234', 12);
    await prisma.user.upsert({
      where: { email: m.email },
      update: {},
      create: {
        email: m.email,
        name: m.name,
        passwordHash: hash,
        role: m.role,
        orgId: org.id,
        emailVerified: true,
      },
    });
  }
  console.log(`   Members: ${members.length}`);

  // ─── Mailboxes ───────────────────────────────────────
  const mailboxes = [
    { email: 'alex@uniqentic.com', displayName: 'Alex — Work', imapHost: 'imap.gmail.com', smtpHost: 'smtp.gmail.com', color: '#2563EB', status: MailboxStatus.SYNCED },
    { email: 'sales@uniqentic.com', displayName: 'Sales Inbox', imapHost: 'outlook.office365.com', smtpHost: 'smtp.office365.com', color: '#7C3AED', status: MailboxStatus.SYNCING },
    { email: 'support@uniqentic.com', displayName: 'Support', imapHost: 'imap.zoho.com', smtpHost: 'smtp.zoho.com', color: '#4F46E5', status: MailboxStatus.SYNCED },
    { email: 'priya@clientcorp.io', displayName: 'Priya — ClientCorp', imapHost: 'mail.clientcorp.io', smtpHost: 'mail.clientcorp.io', color: '#059669', status: MailboxStatus.NEEDS_REAUTH },
  ];

  for (const mb of mailboxes) {
    await prisma.mailbox.upsert({
      where: { orgId_email: { orgId: org.id, email: mb.email } },
      update: {},
      create: {
        orgId: org.id,
        email: mb.email,
        displayName: mb.displayName,
        imapHost: mb.imapHost,
        imapPort: 993,
        imapSecurity: SecurityType.SSL,
        smtpHost: mb.smtpHost,
        smtpPort: 465,
        smtpSecurity: SecurityType.SSL,
        authType: AuthType.APP_PASSWORD,
        status: mb.status,
        lastSyncedAt: new Date(),
      },
    });
  }
  console.log(`   Mailboxes: ${mailboxes.length}`);

  // ─── Invitations ─────────────────────────────────────
  const invitations = [
    { email: 'newdev@uniqentic.com', role: UserRole.MEMBER },
    { email: 'intern@uniqentic.com', role: UserRole.VIEWER },
  ];

  for (const inv of invitations) {
    await prisma.invitation.create({
      data: {
        orgId: org.id,
        email: inv.email,
        role: inv.role,
        invitedBy: owner.id,
        token: `tok_${Math.random().toString(36).slice(2, 10)}`,
        status: InvStatus.PENDING,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    });
  }
  console.log(`   Invitations: ${invitations.length}`);

  // ─── API Key ────────────────────────────────────────
  const apiKeyHash = await bcrypt.hash('uq_live_sk_demo_key_for_testing', 12);
  await prisma.apiKey.create({
    data: {
      orgId: org.id,
      userId: owner.id,
      name: 'Demo API Key',
      keyHash: apiKeyHash,
      keyPrefix: 'uq_live_s',
      scopes: ['read', 'send', 'manage-mailboxes'],
    },
  });
  console.log(`   API Key: demo key created`);

  console.log('\n✅ Seed complete!');
  console.log('   Login with: alex@uniqentic.com / demo1234');
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
