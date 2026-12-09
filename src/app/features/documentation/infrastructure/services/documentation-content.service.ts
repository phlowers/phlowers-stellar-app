import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { catchError, map, Observable, throwError } from 'rxjs';
import { environment } from '@src/environments/environment';
import { DEFAULT_DOCUMENTATION_CONTENT_LANG } from './documentation-content.constantes';
import { applyDocumentationPlaceholders, buildDocumentationContentUrl } from './documentation-content.helpers';
import { DocumentationContentName } from './documentation-content.interfaces';

/** Loads the markdown documents (information notice, accessibility...) displayed by the documentation page. */
@Injectable({ providedIn: 'root' })
export class DocumentationContentService {
  private readonly http = inject(HttpClient);

  /**
   * Fetches a markdown document in the given language, falling back to the default language when that file does
   * not exist. The `{{ appName }}` placeholder is already replaced in the emitted markdown.
   *
   * @param name document to load
   * @param lang language of the document (active language of the app)
   * @returns an observable emitting the markdown, in error when neither file can be loaded
   */
  getContent(name: DocumentationContentName, lang: string): Observable<string> {
    return this.fetch(name, lang).pipe(
      catchError((error: unknown) => {
        return lang === DEFAULT_DOCUMENTATION_CONTENT_LANG
          ? throwError(() => error)
          : this.fetch(name, DEFAULT_DOCUMENTATION_CONTENT_LANG);
      }),
      map((markdown) => applyDocumentationPlaceholders(markdown, environment.appName))
    );
  }

  private fetch(name: DocumentationContentName, lang: string): Observable<string> {
    return this.http.get(buildDocumentationContentUrl(name, lang), { responseType: 'text' });
  }
}
