/**
 * Starts building a program and returns a function to ask for it: undefined while it is being built, null if it failed.
 * Asking a browser to wait for it instead would hold up the whole screen for a tenth of a second.
 */
export function createProgram(
  gl: WebGLRenderingContext,
  vertex: string,
  fragment: string,
  /** In the order of their numbers */
  attributes: string[]
): () => WebGLProgram | null | undefined {
  const program = gl.createProgram()
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type)
    if (!shader) return () => null
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
    // Goes away together with the program
    gl.deleteShader(shader)
  }
  attributes.forEach((name, i) => gl.bindAttribLocation(program, i, name))
  gl.linkProgram(program)

  const parallel = gl.getExtension("KHR_parallel_shader_compile")
  let result: WebGLProgram | null | undefined
  return () => {
    if (result !== undefined) return result
    if (parallel && !gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR)) return undefined
    return (result = gl.getProgramParameter(program, gl.LINK_STATUS) ? program : null)
  }
}

/** Finds each uniform once */
export function uniformsOf<Name extends string>(gl: WebGLRenderingContext, program: WebGLProgram, names: Name[]) {
  return Object.fromEntries(names.map((name) => [name, gl.getUniformLocation(program, name)])) as Record<
    Name,
    WebGLUniformLocation | null
  >
}
