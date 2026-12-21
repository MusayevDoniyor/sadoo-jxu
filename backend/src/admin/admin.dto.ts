import { Type } from 'class-transformer';
import { ArrayUnique, IsArray, IsBoolean, IsEmail, IsIn, IsInt, IsNumber, IsObject, IsOptional, IsString, Matches, Max, MaxLength, Min, MinLength } from 'class-validator';
import { ADMIN_PERMISSIONS, FEATURES, LANGS } from '../common/catalog';

export class PlanDto {
  @IsOptional() @IsString() @Matches(/^[A-Z0-9_]{2,32}$/, { message: 'slug: A-Z, 0-9, _ (2-32)' }) slug?: string;
  @IsOptional() @IsString() @MaxLength(80) name?: string;
  @IsOptional() @IsString() @MaxLength(500) description?: string;
  /** { en: { name, description }, ru: { name, description } } */
  @IsOptional() @IsObject() i18n?: Record<string, { name?: string; description?: string }>;
  @IsOptional() @Type(() => Number) @IsNumber() @Min(0) price?: number;
  @IsOptional() @Type(() => Number) @IsNumber() @Min(0) yearlyPrice?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(3650) durationDays?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) mediaMinutesLimit?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) youtubeLinksLimit?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) conversationsLimit?: number;
  /** 0 = unlimited */
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) documentsLimit?: number;
  @IsOptional() @IsArray() @ArrayUnique() @IsIn(FEATURES as unknown as string[], { each: true }) features?: string[];
  @IsOptional() @IsBoolean() hasWatermark?: boolean;
  @IsOptional() @IsString() @MaxLength(80) aiModel?: string;
  @IsOptional() @IsBoolean() isActive?: boolean;
  @IsOptional() @IsBoolean() isPublic?: boolean;
  @IsOptional() @Type(() => Number) @IsInt() sortOrder?: number;
}

export class UpdateUserDto {
  @IsOptional() @IsBoolean() isActive?: boolean;
  @IsOptional() @IsArray() @ArrayUnique() @IsIn(FEATURES as unknown as string[], { each: true }) extraFeatures?: string[];
  @IsOptional() @IsString() @MaxLength(120) position?: string;
  @IsOptional() @IsString() @MaxLength(120) unit?: string;
  @IsOptional() @IsIn(LANGS as unknown as string[]) language?: string;
}

export class UpdateGroupDto {
  @IsBoolean() isActive!: boolean;
}

export class AssignPlanDto {
  @IsString() planSlug!: string;
  /** 0 = no expiry; omitted = plan default */
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) @Max(3650) durationDays?: number;
}

export class CreateAdminDto {
  @IsEmail() email!: string;
  @IsString() @MinLength(2) @MaxLength(80) name!: string;
  @IsString() @MinLength(8) @MaxLength(128) password!: string;
  @IsIn(['ADMIN', 'SUPER_ADMIN']) role!: 'ADMIN' | 'SUPER_ADMIN';
  @IsOptional() @IsArray() @ArrayUnique() @IsIn(ADMIN_PERMISSIONS as unknown as string[], { each: true }) permissions?: string[];
}

export class UpdateAdminDto {
  @IsOptional() @IsString() @MinLength(2) @MaxLength(80) name?: string;
  @IsOptional() @IsString() @MinLength(8) @MaxLength(128) password?: string;
  @IsOptional() @IsIn(['ADMIN', 'SUPER_ADMIN']) role?: 'ADMIN' | 'SUPER_ADMIN';
  @IsOptional() @IsArray() @ArrayUnique() @IsIn(ADMIN_PERMISSIONS as unknown as string[], { each: true }) permissions?: string[];
  @IsOptional() @IsBoolean() isActive?: boolean;
}

export class SettingsDto {
  @IsOptional() @IsBoolean() maintenanceMode?: boolean;
  @IsOptional() @IsBoolean() registrationEnabled?: boolean;
  @IsOptional() @IsBoolean() botEnabled?: boolean;
  @IsOptional() @IsString() defaultPlanSlug?: string;
  @IsOptional() @Type(() => Number) @IsNumber() @Min(0) referralBonusAmount?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(2000) maxFileSizeMB?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(120) mediaRetentionMonths?: number;
}

export class UpdateTaskDto {
  @IsOptional() @IsIn(['OPEN', 'DONE', 'CANCELLED']) status?: 'OPEN' | 'DONE' | 'CANCELLED';
  /** ISO date (YYYY-MM-DD) or empty string to clear. */
  @IsOptional() @IsString() @Matches(/^(\d{4}-\d{2}-\d{2})?$/, { message: 'dueDate: YYYY-MM-DD' }) dueDate?: string;
}

export class BroadcastDto {
  @IsString() @MinLength(2) @MaxLength(3500) text!: string;
  @IsOptional() @IsIn(['all', ...LANGS]) language?: string;
}
