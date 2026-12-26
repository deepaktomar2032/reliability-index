export function loadEnvironmentFile(): void {
    try {
        process.loadEnvFile()
    } catch {
        // no .env file
    }
}

loadEnvironmentFile()
