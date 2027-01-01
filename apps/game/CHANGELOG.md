# ultimatedarktowergame

## 0.1.7

### Patch Changes

- Updated dependencies [bc27816]
- Updated dependencies [e22f3d5]
- Updated dependencies [e009050]
- Updated dependencies [9c95d1d]
  - @udtc/assets@0.6.0
  - ultimatedarktowerdata@3.4.0

## 0.1.6

### Patch Changes

- Updated dependencies [90d66ef]
- Updated dependencies [d9078b0]
- Updated dependencies [90d66ef]
- Updated dependencies [79f2e60]
- Updated dependencies [90d66ef]
- Updated dependencies [ca946a9]
  - ultimatedarktowerdata@3.3.0
  - @udtc/assets@0.5.0

## 0.1.5

### Patch Changes

- Updated dependencies [036efd2]
- Updated dependencies [036efd2]
  - @udtc/assets@0.4.0
  - ultimatedarktowerdata@3.1.3

## 0.1.4

### Patch Changes

- Updated dependencies [c761017]
- Updated dependencies [c761017]
- Updated dependencies [9013020]
  - @udtc/assets@0.3.0
  - ultimatedarktowerdata@3.1.2

## 0.1.3

### Patch Changes

- c4b5e89: Player, Digital, Creator and Game now resolve their game art from `@udtc/assets` through the
  bundler instead of keeping per-app copies in `public/assets/`.

  **Bug fix — quest markers no longer 404 in Player and Digital.** Their token trees were
  hand-copied and had drifted: `packages/board/example` shipped `tokens/quests/` and the `-token`
  adversary variants, but Player and Digital shipped neither, so `OFFICIAL_QUEST_ART` resolved to
  missing files and quest markers fell back to a plain gold disc. Both apps now carry all 84 token
  images from the single shared source.

  Sizes, per built `dist/`:

  | app     | before | after |
  | ------- | ------ | ----- |
  | Player  | 93 MB  | 74 MB |
  | Digital | 95 MB  | 76 MB |
  | Creator | 34 MB  | 13 MB |

  Creator's saving is the largest because it was emitting the full 22 MB board PNG transitively
  while its own code explicitly wants the downscaled 1400² backdrop; it now imports only that, via
  the dedicated `@udtc/assets/board-small` entry point.

- Updated dependencies [c4b5e89]
- Updated dependencies [c4b5e89]
- Updated dependencies [c4b5e89]
- Updated dependencies [5f9deec]
- Updated dependencies [974549e]
- Updated dependencies [9046309]
  - @udtc/assets@0.2.0
  - ultimatedarktowerdata@3.0.0
  - ultimatedarktower@7.1.2

## 0.1.2

### Patch Changes

- Updated dependencies [cdf7f37]
- Updated dependencies [cdf7f37]
  - ultimatedarktower@7.0.0
  - ultimatedarktowerdata@2.0.0

## 0.1.1

### Patch Changes

- Updated dependencies [6a89e0e]
- Updated dependencies [6a89e0e]
- Updated dependencies [62da52b]
  - ultimatedarktower@6.0.0
  - ultimatedarktowerdata@1.0.0
