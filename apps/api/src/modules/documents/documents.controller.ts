import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  StreamableFile,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { IsOptional, IsString, IsUUID } from 'class-validator';
import { AuthUserDto } from '@dawood/contracts';
import { CurrentUser } from '../../common/current-user.decorator';
import { Roles } from '../../common/roles.decorator';
import { DocumentsService } from './documents.service';

class UploadMetaDto {
  @IsString()
  ownerType!: string;

  @IsUUID()
  ownerId!: string;

  @IsOptional()
  @IsUUID()
  clientId?: string;

  @IsOptional()
  @IsString()
  visibility?: string;
}

class UpdateDocumentDto {
  @IsOptional()
  @IsString()
  fileName?: string;

  @IsOptional()
  @IsString()
  visibility?: string;
}

@Controller('documents')
export class DocumentsController {
  constructor(private readonly documents: DocumentsService) {}

  @Get()
  @Roles(
    'SUPER_ADMIN',
    'MANAGEMENT',
    'INTERIOR_DESIGN_ENGINEER',
    'QUALITY_PROCUREMENT_ENGINEER',
    'FINANCE_ACCOUNTANT',
    'CLIENT',
  )
  list(@CurrentUser() user: AuthUserDto) {
    return this.documents.list(user);
  }

  @Post()
  @Roles(
    'MANAGEMENT',
    'INTERIOR_DESIGN_ENGINEER',
    'QUALITY_PROCUREMENT_ENGINEER',
    'FINANCE_ACCOUNTANT',
    'CLIENT',
  )
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 5 * 1024 * 1024 } }))
  upload(
    @CurrentUser() user: AuthUserDto,
    @UploadedFile() file: Express.Multer.File,
    @Body() body: UploadMetaDto,
  ) {
    return this.documents.upload(user, file, body);
  }

  @Patch(':id')
  @Roles(
    'MANAGEMENT',
    'INTERIOR_DESIGN_ENGINEER',
    'QUALITY_PROCUREMENT_ENGINEER',
    'FINANCE_ACCOUNTANT',
  )
  update(@CurrentUser() user: AuthUserDto, @Param('id') id: string, @Body() body: UpdateDocumentDto) {
    return this.documents.update(user, id, body);
  }

  @Get(':id/download')
  @Roles(
    'SUPER_ADMIN',
    'MANAGEMENT',
    'INTERIOR_DESIGN_ENGINEER',
    'QUALITY_PROCUREMENT_ENGINEER',
    'FINANCE_ACCOUNTANT',
    'CLIENT',
  )
  async download(@CurrentUser() user: AuthUserDto, @Param('id') id: string) {
    const { doc, stream } = await this.documents.download(user, id);
    const safeName = doc.fileName.replace(/["\r\n]/g, '_');
    return new StreamableFile(stream, {
      type: doc.contentType,
      disposition: `attachment; filename="${safeName}"`,
    });
  }
}
