# 0012. Product cut-outs run locally on the original ISNet model

- **Status:** Accepted, pending a check on real product photos (see Consequences)
- **Date:** 2026-12-22

## Context

Product photos are cut out and composited onto a generated background (ADR 0003), so every product photo needs its background removed. There is no budget for a paid API, and the VPS has no GPU. Licences matter: AGPL code or models could oblige us to release the whole app under AGPL.

Spikes on a server without a GPU (6 cores, 11 GB RAM), one 1080×1080 photo of a mug:

| Option                                                             | Result                              | Licence        |
| ------------------------------------------------------------------ | ----------------------------------- | -------------- |
| `@imgly/background-removal-node`                                   | Clean, 6 to 7 s                     | AGPL-3.0       |
| BiRefNet lite, through `@huggingface/transformers`                 | About 6 GB RAM, unfinished in 6 min | MIT            |
| ISNet from `onnx-community`, through `@huggingface/transformers`   | Clean, about 2 s                    | AGPL-3.0       |
| **Original ISNet (`isnet-general-use.onnx`) + `onnxruntime-node`** | Clean, about 2 s, 1.6 GB RAM        | **Apache-2.0** |

## Decision

- The worker cuts out product photos with the original ISNet model from [`xuebinqin/DIS`](https://github.com/xuebinqin/DIS), in the ONNX export that `rembg` publishes, run by `onnxruntime-node`. `sharp` does the resizing and applies the mask.
- Each photo is cut out once, the first time a design needs it, and the result is stored under `media.cutout_key`. (Until 2026-12-25 this said "after upload". Waiting for the first design needs no second queue, and costs a run a few seconds per product, once.)
- The model file (about 170 MB) goes into the worker image at build time, with a checksum. It is not committed.

## Consequences

- Cut-outs are free and private, and need no network.
- We own about 50 lines of pre- and post-processing.
- The worker needs about 1 GB of RAM during a cut-out, so they run one at a time. The model is loaded for each photo and released after it, so an idle worker needs none of that (2026-12-25; before that we measured 1.6 GB, with the memory arena of the runtime on).
- Pieces smaller than 1% of the product, such as the corner of a menu beside a glass, are removed. Several products in one photo all stay.
- **Checked on 2026-12-24** with four real phone photos: two drinks in clear glasses came out clean. Two see-through bags of food held in a hand did not: parts of the hand stayed or left holes. Such a photo is shown whole, in a frame.
- **Still to check:** food on a plate, a labelled package, and a photo from straight above. If the results are poor, a new ADR replaces this one.

## Alternatives considered

- The other three rows of the table: two are AGPL, and one needs too much memory and time without a GPU.
- **RMBG-1.4**: not under a standard open-source licence.
- **A hosted API**: a cost per image, and another external service that can fail during the demo.
