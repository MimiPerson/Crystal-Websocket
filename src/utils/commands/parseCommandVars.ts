import { readJSON } from "../data/readJSON"


export async function parseCommandVars(vars: string): Promise<string> {
    const strArray = vars.match(/(\$\$[^$]+?\$\$)/g) || []
    let finalString: string = vars

    for (const str of strArray) {
        const triggerName = str.replaceAll("$$", "").split(" ")[0]
        const varName = str.replaceAll("$$", "").split(" ").slice(1).join(" ").trim()

        switch (triggerName) {
            case "JSON":
                const dataPath = varName.split(".")
                const json = await readJSON(`./jsonFiles/${dataPath[0]}.json`)
                let jsonData = json
                for (let i = 1; i < dataPath.length; i++) {
                    jsonData = jsonData[dataPath[i]]
                }

                finalString = finalString.replace(str, jsonData)
                break
            case "math":
                const result = eval(varName)
                finalString = finalString.replace(str, result)
                break
        }







    }
    return finalString


}
