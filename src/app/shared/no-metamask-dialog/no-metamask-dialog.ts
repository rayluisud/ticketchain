import { Component } from '@angular/core';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';

@Component({
  selector: 'app-no-metamask-dialog',
  standalone: true,
  imports: [MatDialogModule, MatButtonModule, MatIconModule],
  templateUrl: './no-metamask-dialog.html',
  styleUrl: './no-metamask-dialog.css'
})
export class NoMetamaskDialogComponent {
  constructor(private dialogRef: MatDialogRef<NoMetamaskDialogComponent>) {}

  irAMetaMask() {
    window.open('https://metamask.io/download/', '_blank');
    this.dialogRef.close();
  }

  cerrar() {
    this.dialogRef.close();
  }
}