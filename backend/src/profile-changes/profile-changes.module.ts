import { Module } from '@nestjs/common';
import { ProfileChangesService } from './profile-changes.service';
import { ProfileChangesController } from './profile-changes.controller';
import { PrismaModule } from '../prisma/prisma.module';
import { AuthModule } from '../auth/auth.module';
import { UsersModule } from '../users/users.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { AuditLogsModule } from '../audit-logs/audit-logs.module';

@Module({
    imports: [PrismaModule, AuthModule, UsersModule, NotificationsModule, AuditLogsModule],
    controllers: [ProfileChangesController],
    providers: [ProfileChangesService],
    exports: [ProfileChangesService],
})
export class ProfileChangesModule {}
