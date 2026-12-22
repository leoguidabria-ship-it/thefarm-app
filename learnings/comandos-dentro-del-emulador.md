# En Windows, `firebase emulators:exec` corre su comando en `cmd`, no en bash

Un comando con `;`, comillas simples o caracteres que no son ASCII falla con «is not recognized as an internal or
external command» y no corre nada. Va en un archivo y se llama `bash archivo.sh` (así lo hace `evals/run.sh`).
