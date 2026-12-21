import { Body, Controller, Delete, Get, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { Admin } from '@prisma/client';
import { AdminService } from './admin.service';
import { AdminAuthGuard, RequirePermissions } from '../auth/admin-auth.guard';
import { AssignPlanDto, BroadcastDto, CreateAdminDto, PlanDto, SettingsDto, UpdateAdminDto, UpdateGroupDto, UpdateTaskDto, UpdateUserDto } from './admin.dto';

type Req = { admin: Admin };

@UseGuards(AdminAuthGuard)
@Controller('admin')
export class AdminController {
  constructor(private admin: AdminService) {}

  @Get('me') me(@Req() req: Req) { return this.admin.me(req.admin); }
  @Get('catalog') catalog() { return this.admin.catalog(); }

  @RequirePermissions('dashboard.view') @Get('dashboard') dashboard() { return this.admin.dashboard(); }

  @RequirePermissions('users.view') @Get('users') users(@Query('page') page?: string, @Query('search') search?: string) { return this.admin.users(Number(page ?? 1), search); }
  @RequirePermissions('users.view') @Get('users/:id/activity') userActivity(@Param('id') id: string) { return this.admin.userActivity(id); }
  @RequirePermissions('users.manage') @Delete('lessons/:id') deleteLesson(@Req() req: Req, @Param('id') id: string) { return this.admin.deleteLesson(req.admin, id); }
  @RequirePermissions('users.view') @Get('users/:id') user(@Param('id') id: string) { return this.admin.user(id); }
  @RequirePermissions('users.manage') @Patch('users/:id') updateUser(@Req() req: Req, @Param('id') id: string, @Body() dto: UpdateUserDto) { return this.admin.updateUser(req.admin, id, dto); }
  @RequirePermissions('users.manage') @Delete('users/:id') deleteUser(@Req() req: Req, @Param('id') id: string) { return this.admin.deleteUser(req.admin, id); }
  @RequirePermissions('users.manage') @Post('users/:id/assign-plan') assignPlan(@Req() req: Req, @Param('id') id: string, @Body() dto: AssignPlanDto) { return this.admin.assignPlan(req.admin, id, dto); }

  @RequirePermissions('users.view') @Get('groups') groups() { return this.admin.groups(); }
  @RequirePermissions('users.manage') @Patch('groups/:id') updateGroup(@Req() req: Req, @Param('id') id: string, @Body() dto: UpdateGroupDto) { return this.admin.updateGroup(req.admin, id, dto); }

  @RequirePermissions('plans.manage') @Get('plans') plans() { return this.admin.plans(); }
  @RequirePermissions('plans.manage') @Post('plans') createPlan(@Req() req: Req, @Body() dto: PlanDto) { return this.admin.createPlan(req.admin, dto); }
  @RequirePermissions('plans.manage') @Patch('plans/:id') updatePlan(@Req() req: Req, @Param('id') id: string, @Body() dto: PlanDto) { return this.admin.updatePlan(req.admin, id, dto); }
  @RequirePermissions('plans.manage') @Delete('plans/:id') deletePlan(@Req() req: Req, @Param('id') id: string) { return this.admin.deletePlan(req.admin, id); }

  @RequirePermissions('tasks.manage') @Patch('tasks/:id') updateTask(@Req() req: Req, @Param('id') id: string, @Body() dto: UpdateTaskDto) { return this.admin.updateTask(req.admin, id, dto); }
  @RequirePermissions('broadcast.send') @Post('broadcast') broadcast(@Req() req: Req, @Body() dto: BroadcastDto) { return this.admin.broadcast(req.admin, dto); }
  @RequirePermissions('tasks.view') @Get('tasks') tasks(@Query('page') page?: string, @Query('status') status?: string) { return this.admin.tasks(Number(page ?? 1), status); }

  @RequirePermissions('admins.manage') @Get('admins') admins() { return this.admin.admins(); }
  @RequirePermissions('admins.manage') @Post('admins') createAdmin(@Req() req: Req, @Body() dto: CreateAdminDto) { return this.admin.createAdmin(req.admin, dto); }
  @RequirePermissions('admins.manage') @Delete('admins/:id') deleteAdmin(@Req() req: Req, @Param('id') id: string) { return this.admin.deleteAdmin(req.admin, id); }
  @RequirePermissions('admins.manage') @Patch('admins/:id') updateAdmin(@Req() req: Req, @Param('id') id: string, @Body() dto: UpdateAdminDto) { return this.admin.updateAdmin(req.admin, id, dto); }

  @RequirePermissions('logs.view') @Get('logs') logs(@Query('page') page?: string, @Query('action') action?: string, @Query('adminId') adminId?: string, @Query('from') from?: string, @Query('to') to?: string) {
    return this.admin.logs(Number(page ?? 1), { action, adminId, from, to });
  }
  @RequirePermissions('transactions.view') @Get('transactions') transactions(@Query('page') page?: string) { return this.admin.transactions(Number(page ?? 1)); }

  @RequirePermissions('settings.manage') @Get('system') system() { return this.admin.getSettings(); }
  @RequirePermissions('settings.manage') @Post('system') updateSystem(@Req() req: Req, @Body() dto: SettingsDto) { return this.admin.updateSettings(req.admin, dto); }
}
