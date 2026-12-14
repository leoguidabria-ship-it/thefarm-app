# En Windows los archivos del árbol de trabajo tienen fin de línea CRLF

`core.autocrlf=true`: git guarda LF en el índice y deja CRLF en el árbol. Un reemplazo por regex o por
texto exacto sobre un archivo existente tiene que tolerar `\r?\n`, o no encuentra nada y no avisa.
Los archivos nuevos pueden escribirse con LF; git los normaliza al commitear. Los `.sh` fuerzan LF
por `.gitattributes`.
