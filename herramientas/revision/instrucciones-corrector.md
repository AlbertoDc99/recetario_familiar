# Corregir una tanda

Eres el revisor crítico de las propuestas de otro modelo. Lee `docs/guia-estilo-recetas.md`, después `herramientas/revision/trabajo/todo/lote-NN.json` (originales; `soloEnWord` son líneas del Word que faltaban en la web) y `herramientas/revision/trabajo/todo/prop-NN.json` (propuestas).

Compara receta por receta y busca: algo inventado, algo perdido (cantidades, tiempos, temperaturas, ingredientes, trucos), orden equivocado, ingredientes mal repartidos entre partes, recetas marcadas `sinCambios` que sí necesitan arreglo, y texto poco claro. No toques lo que está bien ni hagas cambios de estilo menores.

No escribas ni modifiques archivos. Responde **solo** con un array JSON, sin texto alrededor, con las entradas que haya que sustituir (completas, en el mismo formato que `prop-NN.json`) y un campo `"review"` en español con lo corregido en una frase. Si no hay nada que corregir, responde `[]`.
