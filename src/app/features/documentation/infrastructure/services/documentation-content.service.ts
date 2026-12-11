import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { catchError, map, Observable, throwError } from 'rxjs';
import { environment } from '@src/environments/environment';
import { DEFAULT_DOCUMENTATION_CONTENT_LANG } from './documentation-content.constantes';
import {
  applyDocumentationPlaceholders,
  buildDocumentationContentUrl,
  buildDocumentationLinksUrl,
  isHtmlContentType,
  parseExternalLinks
} from './documentation-content.helpers';
import { DocumentationContentName, ExternalLink } from './documentation-content.interfaces';

/** Loads the markdown documents and the link cards displayed by the documentation page. */
@Injectable({ providedIn: 'root' })
export class DocumentationContentService {
  private readonly http = inject(HttpClient);

  /**
   * Fetches a markdown document in the given language, falling back to the default language when that file does
   * not exist or is answered with an HTML page (SPA shell served with `200` for a missing file). The
   * `{{ appName }}` placeholder is already replaced in the emitted markdown.
   *
   * @param name document to load
   * @param lang language of the document (active language of the app)
   * @returns an observable emitting the markdown, in error when neither file can be loaded
   */
  getContent(name: DocumentationContentName, lang: string): Observable<string> {
    return this.withLangFallback(lang, (fileLang) =>
      this.loadMarkdown(buildDocumentationContentUrl(name, fileLang))
    ).pipe(map((markdown) => applyDocumentationPlaceholders(markdown, environment.appName)));
  }

  /**
   * Fetches the link cards of the user manual tab in the given language, falling back to the default language when
   * that file does not exist. Invalid entries of the file are dropped (see `parseExternalLinks`).
   *
   * @param lang language of the file (active language of the app)
   * @returns an observable emitting the valid links, in error when neither file can be loaded
   */
  getLinks(lang: string): Observable<ExternalLink[]> {
    return this.withLangFallback(lang, (fileLang) => this.http.get<unknown>(buildDocumentationLinksUrl(fileLang))).pipe(
      map((raw) => parseExternalLinks(raw, environment.appName))
    );
  }

  private loadMarkdown(url: string): Observable<string> {
    return this.http.get(url, { responseType: 'text', observe: 'response' }).pipe(
      map((response) => {
        if (isHtmlContentType(response.headers.get('Content-Type'))) {
          throw new Error(`Expected markdown but received an HTML page for ${url}`);
        }
        return response.body ?? '';
      })
    );
  }

  private withLangFallback<T>(lang: string, load: (fileLang: string) => Observable<T>): Observable<T> {
    return load(lang).pipe(
      catchError((error: unknown) =>
        lang === DEFAULT_DOCUMENTATION_CONTENT_LANG ? throwError(() => error) : load(DEFAULT_DOCUMENTATION_CONTENT_LANG)
      )
    );
  }
}
