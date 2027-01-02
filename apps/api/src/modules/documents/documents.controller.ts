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
import { RequirePermissions } from '../../common/permissions.decorator';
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
  @RequirePermissions('documents.read')
  list(@CurrentUser() user: AuthUserDto) {
    return this.documents.list(user);
  }

  @Post()
  @RequirePermissions('documents.create')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 5 * 1024 * 1024 } }))
  upload(
    @CurrentUser() user: AuthUserDto,
    @UploadedFile() file: Express.Multer.File,
    @Body() body: UploadMetaDto,
  ) {
    return this.documents.upload(user, file, body);
  }

  @Patch(':id')
  @RequirePermissions('documents.update')
  update(@CurrentUser() user: AuthUserDto, @Param('id') id: string, @Body() body: UpdateDocumentDto) {
    return this.documents.update(user, id, body);
  }

  @Get(':id/download')
  @RequirePermissions('documents.read')
  async download(@CurrentUser() user: AuthUserDto, @Param('id') id: string) {
    const { doc, stream } = await this.documents.download(user, id);
    const safeName = doc.fileName.replace(/["\r\n]/g, '_');
    return new StreamableFile(stream, {
      type: doc.contentType,
      disposition: `attachment; filename="${safeName}"`,
    });
  }
}
