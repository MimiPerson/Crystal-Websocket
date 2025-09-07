export type ChatCommandOLD = {
    name: string,
    function: string | null,
    command: string,
    message: string
}
export type ChatCommand = {
    name: string,
    functionName: string | null,
    functionPath: string | null,
    command: string,
    aliases: string[],
    chatLines: number,
    timeout: number,
    message: string | null
}