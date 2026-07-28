import { Global, Module } from '@nestjs/common';
import { PrismaModule } from './prisma/prisma.module';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { RolesGuard } from './guards/roles.guard';
import { OrgMemberGuard } from './guards/org-member.guard';

@Global()
@Module({
  imports: [PrismaModule],
  providers: [JwtAuthGuard, RolesGuard, OrgMemberGuard],
  exports: [PrismaModule, JwtAuthGuard, RolesGuard, OrgMemberGuard],
})
export class CommonModule {}
