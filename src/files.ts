/** The address of a file in public/. Its version follows its content, so a browser never mixes a new page with an old picture. */
declare const FILE_VERSIONS: Record<string, string>
const versions: Record<string, string> = typeof FILE_VERSIONS === 'undefined' ? {} : FILE_VERSIONS
export const file = (path: string) => `${import.meta.env.BASE_URL}${path}${versions[path] ? `?v=${versions[path]}` : ''}`
