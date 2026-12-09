import {
  Body,
  Controller,
  Delete,
  Get,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Put,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiProduces,
  ApiTags,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { Role } from '../../../generated/prisma/client';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { CreateTenantDto } from './dto/create-tenant.dto';
import { ExportTempResidenceDto } from './dto/export-temp-residence.dto';
import { QueryTenantDto } from './dto/query-tenant.dto';
import { UpdateTenantDto } from './dto/update-tenant.dto';
import { TenantsService } from './tenants.service';

@ApiTags('Tenants')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN_BQT, Role.STAFF_BQT)
@Controller('tenants')
export class TenantsController {
  constructor(private readonly tenantsService: TenantsService) {}

  @Get()
  @ApiOperation({
    summary:
      'Tra cứu danh sách khách thuê có phân trang, lọc phòng/trạng thái và tìm theo CCCD/SĐT/tên',
  })
  findAll(@Query() query: QueryTenantDto) {
    return this.tenantsService.findAll(query);
  }

  @Get('export-temp-residence')
  @ApiProduces(
    'application/json',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  )
  @ApiOperation({
    summary:
      'Kiểm tra thiếu thông tin & xuất danh sách khai báo tạm trú (JSON hoặc file Excel .xlsx)',
  })
  async exportTempResidence(
    @Query() query: ExportTempResidenceDto,
    @Res() res: Response,
  ) {
    if ((query.format ?? 'json') === 'xlsx') {
      const buffer = await this.tenantsService.buildTempResidenceExcel(
        query.roomId,
      );
      res.setHeader(
        'Content-Type',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      );
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="khai-bao-tam-tru.xlsx"',
      );
      return res.send(buffer);
    }

    const data = await this.tenantsService.getTempResidencePreview(
      query.roomId,
    );
    return res.status(HttpStatus.OK).json({
      statusCode: HttpStatus.OK,
      message: 'Thành công',
      data,
      timestamp: new Date().toISOString(),
    });
  }

  @Get(':id')
  @ApiOperation({ summary: 'Xem chi tiết hồ sơ khách thuê' })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.tenantsService.findOne(id);
  }

  @Post()
  @ApiOperation({ summary: 'Thêm khách thuê mới vào phòng' })
  create(@Body() dto: CreateTenantDto, @CurrentUser('id') userId: number) {
    return this.tenantsService.create(dto, userId);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Cập nhật hồ sơ khách thuê' })
  updatePut(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateTenantDto,
    @CurrentUser('id') userId: number,
  ) {
    return this.tenantsService.update(id, dto, userId);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Cập nhật hồ sơ hoặc trạng thái khách thuê' })
  updatePatch(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateTenantDto,
    @CurrentUser('id') userId: number,
  ) {
    return this.tenantsService.update(id, dto, userId);
  }

  @Roles(Role.ADMIN_BQT)
  @Delete(':id')
  @ApiOperation({ summary: 'Xóa hồ sơ khách thuê (chỉ ADMIN_BQT)' })
  remove(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('id') userId: number,
  ) {
    return this.tenantsService.remove(id, userId);
  }
}
