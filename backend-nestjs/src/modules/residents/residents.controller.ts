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
import { CreateResidentDto } from './dto/create-resident.dto';
import { ExportTempResidenceDto } from './dto/export-temp-residence.dto';
import { QueryResidentDto } from './dto/query-resident.dto';
import { UpdateResidentDto } from './dto/update-resident.dto';
import { ResidentsService } from './residents.service';

@ApiTags('Residents')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(Role.ADMIN_BQT, Role.STAFF_BQT)
@Controller('residents')
export class ResidentsController {
  constructor(private readonly residentsService: ResidentsService) {}

  @Get()
  @ApiOperation({
    summary:
      'Tra cứu cư dân theo hộ gia đình, tầng, hình thức cư trú hoặc CCCD/SĐT/tên/mã căn hộ',
  })
  findAll(@Query() query: QueryResidentDto) {
    return this.residentsService.findAll(query);
  }

  @Get('export-temp-residence')
  @ApiProduces(
    'application/json',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  )
  @ApiOperation({
    summary:
      'Kiểm tra thiếu thông tin & xuất danh sách khai báo tạm trú chung cư (JSON hoặc Excel .xlsx)',
  })
  async exportTempResidence(
    @Query() query: ExportTempResidenceDto,
    @Res() res: Response,
  ) {
    if ((query.format ?? 'json') === 'xlsx') {
      const buffer = await this.residentsService.buildTempResidenceExcel(query);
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

    const data = await this.residentsService.getTempResidencePreview(query);
    return res.status(HttpStatus.OK).json({
      statusCode: HttpStatus.OK,
      message: 'Thành công',
      data,
      timestamp: new Date().toISOString(),
    });
  }

  @Get(':id')
  @ApiOperation({ summary: 'Xem chi tiết hồ sơ cư dân' })
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.residentsService.findOne(id);
  }

  @Post()
  @ApiOperation({ summary: 'Thêm cư dân mới vào hộ gia đình' })
  create(
    @Body() dto: CreateResidentDto,
    @CurrentUser('id') userId: number,
  ) {
    return this.residentsService.create(dto, userId);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Cập nhật toàn bộ hồ sơ cư dân' })
  updatePut(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateResidentDto,
    @CurrentUser('id') userId: number,
  ) {
    return this.residentsService.update(id, dto, userId);
  }

  @Patch(':id')
  @ApiOperation({
    summary: 'Cập nhật hồ sơ, vai trò Chủ hộ hoặc trạng thái cư trú của cư dân',
  })
  updatePatch(
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateResidentDto,
    @CurrentUser('id') userId: number,
  ) {
    return this.residentsService.update(id, dto, userId);
  }

  @Roles(Role.ADMIN_BQT)
  @Delete(':id')
  @ApiOperation({ summary: 'Xóa hồ sơ cư dân (chỉ ADMIN_BQT)' })
  remove(
    @Param('id', ParseIntPipe) id: number,
    @CurrentUser('id') userId: number,
  ) {
    return this.residentsService.remove(id, userId);
  }
}
