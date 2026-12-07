import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { IonicModule } from '@ionic/angular/lazy';

import { AvisoPageRoutingModule } from './aviso-routing.module';

import { AvisoPage } from './aviso.page';

@NgModule({
  imports: [
    CommonModule,
    FormsModule,
    IonicModule,
    AvisoPageRoutingModule
  ],
  declarations: [AvisoPage]
})
export class AvisoPageModule {}
