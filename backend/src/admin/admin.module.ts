import { Module } from '@nestjs/common';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';
import { AuthModule } from '../auth/auth.module';
import { StorageModule } from '../storage/storage.module';
import { BotModule } from '../bot/bot.module';
import { GroupsModule } from '../groups/groups.module';
@Module({ imports: [AuthModule, StorageModule, BotModule, GroupsModule], controllers: [AdminController], providers: [AdminService] }) export class AdminModule {}
