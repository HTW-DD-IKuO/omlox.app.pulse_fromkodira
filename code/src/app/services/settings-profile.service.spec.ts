import { SettingsProfileService } from './settings-profile.service'

describe('SettingsProfileService', () => {
    const keys = ['omlox_settings_profiles', 'omlox_current_profile']
    let saved: (string | null)[]

    beforeEach(() => {
        saved = keys.map((key) => localStorage.getItem(key))
        keys.forEach((key) => localStorage.removeItem(key))
    })

    afterEach(() => {
        keys.forEach((key, index) => {
            const value = saved[index]
            if (value === null) localStorage.removeItem(key)
            else localStorage.setItem(key, value)
        })
    })

    it('adds the HTW profile once without replacing saved configuration', () => {
        const service = new SettingsProfileService()
        const htw = service.getProfileById('htw-dresden')!
        expect(htw.config.hubBaseUrl).toBe('http://141.56.115.140:8080/corivahub/v2')
        expect(htw.config.websocketUrl).toBe('ws://141.56.115.140:8080/corivahub/v2/ws/socket')
        expect(htw.config.providerId).toBe('ba6d5ece-f145-40ab-b0c9-ebb1f4bfc4a3')
        const trackableId = htw.config.trackableId
        service.updateProfile(htw.id, { ...htw.config, providerId: 'existing-provider' })

        const reloaded = new SettingsProfileService()
        expect(reloaded.profiles().filter((profile) => profile.id === htw.id).length).toBe(1)
        expect(reloaded.getProfileById(htw.id)?.config.providerId).toBe('existing-provider')
        expect(reloaded.getProfileById(htw.id)?.config.trackableId).toBe(trackableId)
    })

    it('persists an edited trackable ID and retains it when no replacement is supplied', () => {
        const service = new SettingsProfileService()
        const profile = service.currentProfile()!
        service.updateProfile(profile.id, { ...profile.config, trackableId: '  existing-trackable  ' })

        const reloaded = new SettingsProfileService()
        const updated = reloaded.getProfileById(profile.id)!
        expect(updated.config.trackableId).toBe('existing-trackable')
        reloaded.updateProfile(profile.id, { ...updated.config, trackableId: '' })
        expect(reloaded.currentProfile()?.config.trackableId).toBe('existing-trackable')
    })
})
