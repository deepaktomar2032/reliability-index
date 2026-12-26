module.exports = {
    bankingApi: {
        input: { target: './src/banking-api/external/banking-api.openapi.yaml' },
        output: {
            client: 'zod',
            mode: 'single',
            target: './src/banking-api/external/banking-api.zod.ts',
            prettier: false
        }
    }
}
