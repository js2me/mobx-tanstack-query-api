<img src="docs/public/logo.png" align="right" width="156" alt="logo" />

# mobx-tanstack-query-api  

[![NPM version][npm-image]][npm-url] [![build status][github-build-actions-image]][github-actions-url] [![npm download][download-image]][download-url] [![bundle size][bundlephobia-image]][bundlephobia-url]


[npm-image]: http://img.shields.io/npm/v/mobx-tanstack-query-api.svg
[npm-url]: http://npmjs.org/package/mobx-tanstack-query-api
[github-build-actions-image]: https://github.com/js2me/mobx-tanstack-query-api/workflows/Build/badge.svg
[github-actions-url]: https://github.com/js2me/mobx-tanstack-query-api/actions
[download-image]: https://img.shields.io/npm/dm/mobx-tanstack-query-api.svg
[download-url]: https://npmjs.org/package/mobx-tanstack-query-api
[bundlephobia-url]: https://bundlephobia.com/result?p=mobx-tanstack-query-api
[bundlephobia-image]: https://badgen.net/bundlephobia/minzip/mobx-tanstack-query-api

API codegen from swagger for `mobx-tanstack-query`    

[Make a one-time donation on Boosty](https://boosty.to/js2me/donate)

## [Read the docs →](https://js2me.github.io/mobx-tanstack-query-api/)   


```ts
import { reaction, observable } from "mobx";
import { getFruits, getFruit } from "@/shared/api";

const selectedFruitId = observable.box(null);

export const fruitsQuery = getFruits.toQuery({});

reaction(
  () => fruitsQuery.isLoading,
  (isLoading) => {
    if (!isLoading) {
      console.log("🥝 🍓 🥭 fruits loaded!");
    }
  }
);


export const fruitQuery = getFruit.toQuery({
  params: () => { // reactive
    const fruitId = selectedFruitId.get();

    if (!fruitId) return;

    return {
      fruitId,
    }
  }
});


selectedFruitId.set(1);
```