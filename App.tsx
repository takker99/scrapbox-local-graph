/// <reference no-default-lib="true" />
/// <reference lib="esnext" />
/// <reference lib="dom" />
/** @jsx h */
/** @jsxFrag Fragment */

import { h, useCallback, useEffect, useRef, useState } from "./deps/preact.tsx";

import { LinkData } from "./types.ts";
import { Graph } from "./Graph.tsx";
import { convert } from "./convert.ts";
import { isErr, unwrapOk } from "./deps/option-t.ts";
import type { Result } from "./deps/option-t.ts";
import {
  findLatestCache,
  getLinks1hop,
  getLinks2hop,
  getPage,
  Page,
  RelatedPage,
  Scrapbox,
} from "./deps/scrapbox.ts";
declare const scrapbox: Scrapbox;

export interface AppProps {
  css: string;
}

interface PagedLinks {
  pagination: {
    hasNext: boolean;
    nextId: string | null;
  };
}

/** キャッシュを優先してページデータを取得する */
async function fetchPage(
  project: string,
  title: string,
): Promise<Page | undefined> {
  const req = getPage.toRequest(project, title);
  const res = await findLatestCache(req, { ignoreSearch: true }) ??
    await fetch(req);
  const result = await getPage.fromResponse(res);
  if (isErr(result)) return;
  return unwrapOk(result);
}

/** キャッシュを優先して関連ページをページネーションしながら取得する */
async function fetchRelatedPages<D extends PagedLinks, P>(
  project: string,
  title: string,
  endpoint: {
    toRequest: (
      project: string,
      title: string,
      options?: { nextId?: string },
    ) => Request;
    fromResponse: (res: Response) => Promise<Result<D, unknown>>;
  },
  extract: (data: D) => readonly P[],
): Promise<P[] | undefined> {
  const pages: P[] = [];
  const seen = new Set<string>();
  let nextId: string | undefined;

  while (true) {
    const req = endpoint.toRequest(project, title, { nextId });
    const res = await findLatestCache(req, {
      // cursor付きのrequestはqueryが異なるので、queryを無視せずにcacheを引く
      ignoreSearch: nextId === undefined,
    }) ?? await fetch(req);
    const result = await endpoint.fromResponse(res);
    if (isErr(result)) return;
    const data = unwrapOk(result);
    pages.push(...extract(data));

    const candidate = data.pagination.hasNext ? data.pagination.nextId : null;
    if (!candidate || seen.has(candidate)) return pages;
    seen.add(candidate);
    nextId = candidate;
  }
}

const fetchLinks1hop = (
  project: string,
  title: string,
): Promise<RelatedPage[] | undefined> =>
  fetchRelatedPages(project, title, getLinks1hop, (data) => data.links1hop);

const fetchLinks2hop = (
  project: string,
  title: string,
): Promise<RelatedPage[] | undefined> =>
  fetchRelatedPages(project, title, getLinks2hop, (data) => data.links2hop);

/** 指定した要素にlocal graphを描画する
 */
export const App = (props: AppProps) => {
  const [linkData, setLinkData] = useState<LinkData | undefined>();
  const requestId = useRef(0);

  const callback = useCallback(async () => {
    const id = ++requestId.current;
    setLinkData(undefined);
    if (scrapbox.Layout !== "page") {
      return;
    }

    const project = scrapbox.Project.name;
    const title = scrapbox.Page.title;

    try {
      // ページと関連ページをそれぞれ取得する
      const [page, links1hop, links2hop] = await Promise.all([
        fetchPage(project, title),
        fetchLinks1hop(project, title),
        fetchLinks2hop(project, title),
      ]);
      // ページ遷移中に前のページの非同期結果で描画しないようにする
      if (requestId.current !== id) return;
      if (!page?.persistent || !links1hop || !links2hop) {
        setLinkData(undefined);
        return;
      }

      // データを整形して描画する
      setLinkData(convert(page, links1hop, links2hop));
    } catch {
      if (requestId.current !== id) return;
      setLinkData(undefined);
    }
  }, []);

  useEffect(() => {
    callback();

    scrapbox.addListener("layout:changed", callback);
    scrapbox.addListener("page:changed", callback);

    return () => {
      scrapbox.removeListener("layout:changed", callback);
      scrapbox.removeListener("page:changed", callback);
    };
  }, [callback]);

  return linkData ? <Graph css={props.css} linkData={linkData} /> : null;
};
