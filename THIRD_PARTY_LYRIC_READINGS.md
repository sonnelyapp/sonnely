# Third-party notices: lyric readings

The reading engine uses these unmodified third-party packages and dictionary data.
Their licenses apply separately from Sonnely's AGPL-3.0-only license.

| Component | Version / source | License and complete notice |
| --- | --- | --- |
| @patdx/kuromoji | 1.0.4, [patdx/kuromoji.js](https://github.com/patdx/kuromoji.js), fork of Takuya Asano's kuromoji.js | [Apache-2.0](licenses/lyrics-reading/kuromoji-Apache-2.0.txt) |
| IPADIC dictionary distributed with kuromoji | Unmodified `dict/*.dat.gz` in @patdx/kuromoji 1.0.4, built from `mecab-ipadic-seed` | [NAIST / ICOT terms](licenses/lyrics-reading/IPADIC-COPYING.txt), copyright 2000–2003 Nara Institute of Science and Technology |
| cmu-pronouncing-dictionary | 3.0.0, [words/cmu-pronouncing-dictionary](https://github.com/words/cmu-pronouncing-dictionary) | [ISC](licenses/lyrics-reading/cmu-package-ISC.txt), copyright 2015 Zeke Sikelianos |
| CMU Pronouncing Dictionary data | Included in cmu-pronouncing-dictionary 3.0.0; its generator reads [cmusphinx/cmudict](https://github.com/cmusphinx/cmudict) | [BSD-style notice](licenses/lyrics-reading/cmudict-BSD.txt), copyright 1993–2015 Carnegie Mellon University |

The original upstream notices were checked against:

- [kuromoji LICENSE-2.0.txt](https://github.com/patdx/kuromoji.js/blob/main/LICENSE-2.0.txt)
- [IPADIC COPYING](https://github.com/taku910/mecab/blob/master/mecab-ipadic/COPYING)
- [CMU package license](https://github.com/words/cmu-pronouncing-dictionary/blob/master/license)
- [CMU data LICENSE](https://github.com/cmusphinx/cmudict/blob/master/LICENSE)

The license files are reproduced without modification, including the trailing
non-UTF-8 bytes in upstream IPADIC's COPYING.
No dictionary contents are committed to this repository. The dev/build copy script
serves the installed gzip files from a versioned same-origin directory and includes
this notice and the full license texts alongside them in `NOTICE.txt`.
