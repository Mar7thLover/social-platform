import { Global, Module } from '@nestjs/common';
import { PermissionsService } from './permissions.service';

/** Global so any feature module can inject PermissionsService without re-importing. */
@Global()
@Module({
  providers: [PermissionsService],
  exports: [PermissionsService],
})
export class PermissionsModule {}
