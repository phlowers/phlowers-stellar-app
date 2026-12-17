/**
 * Copyright (c) 2026, RTE (http://www.rte-france.com)
 * This Source Code Form is subject to the terms of the Mozilla Public
 * License, v. 2.0. If a copy of the MPL was not distributed with this
 * file, You can obtain one at http://mozilla.org/MPL/2.0/.
 */
import { DOCUMENT, inject, Injectable } from '@angular/core';
import { LoggerService } from '@core/services/logger/logger.service';
import {
  FileExportOptions,
  FileExportResult,
  FileExportTarget
} from '@core/services/file-export/file-export.interfaces';

/**
 * Saves a generated file on the user's machine.
 * Opens the browser "Save as" picker (`showSaveFilePicker`) when available, otherwise downloads the file
 * through a temporary `<a download>` link.
 *
 * The picker needs the transient user activation of the click that started the export, which expires after a few
 * seconds. `save` fits a file that already exists. When the content takes time to build, call `pickTarget` first,
 * straight from the click, then `write` once the content is ready.
 */
@Injectable({ providedIn: 'root' })
export class FileExportService {
  private readonly document = inject(DOCUMENT);
  private readonly logger = inject(LoggerService);

  /**
   * Saves `content` under `filename`: `pickTarget` then `write`.
   * @param content - The file content
   * @param filename - The suggested file name, extension included
   * @param options - The download MIME type and the file types proposed by the picker
   * @returns How the file was handled
   */
  async save(content: string | Blob, filename: string, options: FileExportOptions): Promise<FileExportResult> {
    const target = await this.pickTarget(filename, options);
    return target === 'cancelled' ? target : this.write(target, content);
  }

  /**
   * Asks the user where to save `filename`, without writing anything yet.
   * Call it straight from the user's click, before any slow work: once the transient user activation has
   * expired the browser refuses the picker. A user cancellation (`AbortError`) resolves `'cancelled'`; any other
   * picker error is logged and resolves a target without handle, which `write` downloads.
   * @param filename - The suggested file name, extension included
   * @param options - The download MIME type and the file types proposed by the picker
   * @returns The target to give to `write`, or `'cancelled'` when the user closed the picker
   */
  async pickTarget(filename: string, options: FileExportOptions): Promise<FileExportTarget | 'cancelled'> {
    let handle: FileSystemFileHandle | null = null;
    if (globalThis.showSaveFilePicker) {
      try {
        handle = await globalThis.showSaveFilePicker({ suggestedName: filename, types: options.pickerTypes });
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled';
        this.logger.error('Failed to open the save file picker', error);
      }
    }
    return { filename, mimeType: options.mimeType, handle };
  }

  /**
   * Writes `content` to a target returned by `pickTarget`. A failure while writing to the picked file is logged
   * and the content is downloaded instead.
   * @param target - The target returned by `pickTarget`
   * @param content - The file content
   * @returns How the file was handled
   */
  async write(target: FileExportTarget, content: string | Blob): Promise<Exclude<FileExportResult, 'cancelled'>> {
    if (target.handle) {
      try {
        const writable = await target.handle.createWritable();
        await writable.write(content);
        await writable.close();
        return 'saved';
      } catch (error) {
        this.logger.error('Failed to write the file chosen in the save file picker', error);
      }
    }

    const url = URL.createObjectURL(new Blob([content], { type: target.mimeType }));
    const link = this.document.createElement('a');
    link.href = url;
    link.download = target.filename;
    link.click();
    URL.revokeObjectURL(url);
    return 'downloaded';
  }
}
