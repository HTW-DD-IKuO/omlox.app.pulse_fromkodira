// Interfaces for structured event data display
export interface StructuredEventField {
    key: string
    value: string
    fullValue?: string // Full value for clipboard, if different from display value
}

// Location Updates Event Structure
export interface LocationUpdatePayload {
    position?: {
        type: string
        coordinates: [number, number, number?]
    }
    source?: string
    provider_type?: string
    provider_id?: string
    trackables?: string[]
    timestamp_generated?: string
    timestamp_sent?: string
    crs?: string
    accuracy?: number
    elevation_ref?: string
    course?: number
}

// Trackable Motions Event Structure
export interface TrackableMotionPayload {
    id?: string
    name?: string
    location?: {
        position?: {
            type: string
            coordinates: [number, number, number?]
        }
        source?: string
        provider_type?: string
        provider_id?: string
        trackables?: string[]
        timestamp_generated?: string
        timestamp_sent?: string
        crs?: string
        accuracy?: number
        elevation_ref?: string
        course?: number
    }
}

// Fence Events Structure
export interface FenceEventPayload {
    id?: string
    fence_id?: string
    event_type?: string
    provider_id?: string
    trackable_id?: string
    trackables?: string[]
    entry_time?: string
}

// Collision Events Structure
export interface CollisionEventPayload {
    id?: string
    collision_type?: string
    start_time?: string
    collision_time?: string
    collisions?: Array<{
        id: string
        object_type: string
        position: {
            type: string
            coordinates: [number, number, number?]
        }
        floor?: number
    }>
    center_distance?: number
}

// GeoJSON structure interfaces
export interface GeoJSONFeature {
    type: string
    properties: {
        provider_type?: string
        timestamp_sent?: string
        timestamp_generated?: string
        crs?: string
        elevation_ref?: string
        provider_id?: string
        trackables?: string[]
        floor?: number
        // fence events specific
        exit_time?: string
        entry_time?: string
        event_type?: string
        id?: string
        fence_id?: string
    }
    geometry: {
        type: string
        coordinates: [number, number, number?]
    }
}

export interface GeoJSONPayload {
    features: GeoJSONFeature[]
}

// Parser utility functions
export class EventParsers {
    static parseLocationUpdate(payload: LocationUpdatePayload): StructuredEventField[] {
        const fields: StructuredEventField[] = []

        if (payload.position?.coordinates) {
            const coords = payload.position.coordinates
            const displayValue =
                coords.length === 3
                    ? `${coords[0].toFixed(5)}, ${coords[1].toFixed(5)}, ${coords[2]}`
                    : `${coords[0].toFixed(5)}, ${coords[1].toFixed(5)}`
            fields.push({
                key: 'Position',
                value: displayValue,
                fullValue: coords.join(', '),
            })
        }

        if (payload.accuracy !== undefined) {
            fields.push({
                key: 'Accuracy',
                value: payload.accuracy.toString(),
            })
        }

        if (payload.elevation_ref) {
            fields.push({
                key: 'Elevation Ref',
                value: payload.elevation_ref,
            })
        }

        if (payload.course !== undefined) {
            fields.push({
                key: 'Course',
                value: payload.course.toString(),
            })
        }

        if (payload.source) {
            fields.push({
                key: 'Source',
                value: payload.source,
            })
        }

        if (payload.provider_id && payload.provider_type) {
            fields.push({
                key: 'Provider',
                value: `${payload.provider_id} (${payload.provider_type})`,
            })
        }

        if (payload.trackables && payload.trackables.length > 0) {
            const displayValue =
                payload.trackables.length > 1 ? `${payload.trackables[0]}, ...` : payload.trackables[0]
            fields.push({
                key: 'Trackables',
                value: displayValue,
                fullValue: payload.trackables.join(', '),
            })
        }

        if (payload.timestamp_generated) {
            fields.push({
                key: 'Generated at',
                value: payload.timestamp_generated,
            })
        }

        if (payload.timestamp_sent) {
            fields.push({
                key: 'Sent at',
                value: payload.timestamp_sent,
            })
        }

        return fields
    }

    static parseTrackableMotion(payload: TrackableMotionPayload): StructuredEventField[] {
        const fields: StructuredEventField[] = []

        if (payload.id) {
            fields.push({
                key: 'ID',
                value: payload.id,
            })
        }

        if (payload.location) {
            // Reuse location parsing logic
            const locationFields = this.parseLocationUpdate(payload.location)
            fields.push(...locationFields)
        }

        return fields
    }

    static parseFenceEvent(payload: FenceEventPayload): StructuredEventField[] {
        const fields: StructuredEventField[] = []

        if (payload.id) {
            fields.push({
                key: 'ID',
                value: payload.id,
            })
        }

        if (payload.fence_id) {
            fields.push({
                key: 'Fence ID',
                value: payload.fence_id,
            })
        }

        if (payload.event_type) {
            fields.push({
                key: 'Type',
                value: payload.event_type,
            })
        }

        if (payload.provider_id) {
            fields.push({
                key: 'Provider',
                value: payload.provider_id,
            })
        }

        if (payload.trackables && payload.trackables.length > 0) {
            const displayValue =
                payload.trackables.length > 1 ? `${payload.trackables[0]}, ...` : payload.trackables[0]
            fields.push({
                key: 'Trackables',
                value: displayValue,
                fullValue: payload.trackables.join(', '),
            })
        }

        if (payload.entry_time) {
            fields.push({
                key: 'Generated at',
                value: payload.entry_time,
            })
        }

        return fields
    }

    static parseCollisionEvent(payload: CollisionEventPayload): StructuredEventField[] {
        const fields: StructuredEventField[] = []

        if (payload.id) {
            fields.push({
                key: 'ID',
                value: payload.id,
            })
        }

        if (payload.collision_type) {
            fields.push({
                key: 'Type',
                value: payload.collision_type,
            })
        }

        if (payload.collision_time) {
            fields.push({
                key: 'Time',
                value: payload.collision_time,
            })
        }

        return fields
    }

    static parseLocationUpdateGeoJSON(payload: GeoJSONPayload): StructuredEventField[] {
        const fields: StructuredEventField[] = []

        if (!payload.features || payload.features.length === 0) {
            return fields
        }

        const feature = payload.features[0]
        const props = feature.properties
        const geometry = feature.geometry

        // Position from geometry
        if (geometry?.coordinates) {
            const coords = geometry.coordinates
            const displayValue =
                coords.length === 3
                    ? `${coords[0].toFixed(5)}, ${coords[1].toFixed(5)}, ${coords[2]}`
                    : `${coords[0].toFixed(5)}, ${coords[1].toFixed(5)}`
            fields.push({
                key: 'Position',
                value: displayValue,
                fullValue: coords.join(', '),
            })
        }

        // Floor from properties
        if (props.floor !== undefined) {
            fields.push({
                key: 'Floor',
                value: props.floor.toString(),
            })
        }

        // Other properties similar to location_updates
        if (props.elevation_ref) {
            fields.push({
                key: 'Elevation Ref',
                value: props.elevation_ref,
            })
        }

        if (props.provider_id && props.provider_type) {
            fields.push({
                key: 'Provider',
                value: `${props.provider_id} (${props.provider_type})`,
            })
        }

        if (props.trackables && props.trackables.length > 0) {
            const displayValue =
                props.trackables.length > 1 ? `${props.trackables[0]}, ...` : props.trackables[0]
            fields.push({
                key: 'Trackables',
                value: displayValue,
                fullValue: props.trackables.join(', '),
            })
        }

        if (props.timestamp_generated) {
            fields.push({
                key: 'Generated at',
                value: props.timestamp_generated,
            })
        }

        if (props.timestamp_sent) {
            fields.push({
                key: 'Sent at',
                value: props.timestamp_sent,
            })
        }

        return fields
    }

    static parseFenceEventGeoJSON(payload: GeoJSONPayload): StructuredEventField[] {
        const fields: StructuredEventField[] = []

        if (!payload.features || payload.features.length === 0) {
            return fields
        }

        const feature = payload.features[0]
        const props = feature.properties

        if (props.id) {
            fields.push({
                key: 'ID',
                value: props.id,
            })
        }

        if (props.fence_id) {
            fields.push({
                key: 'Fence ID',
                value: props.fence_id,
            })
        }

        if (props.event_type) {
            fields.push({
                key: 'Type',
                value: props.event_type,
            })
        }

        if (props.provider_id) {
            fields.push({
                key: 'Provider',
                value: props.provider_id,
            })
        }

        if (props.trackables && props.trackables.length > 0) {
            const displayValue =
                props.trackables.length > 1 ? `${props.trackables[0]}, ...` : props.trackables[0]
            fields.push({
                key: 'Trackables',
                value: displayValue,
                fullValue: props.trackables.join(', '),
            })
        }

        if (props.entry_time) {
            fields.push({
                key: 'Entry time',
                value: props.entry_time,
            })
        }

        if (props.exit_time) {
            fields.push({
                key: 'Exit time',
                value: props.exit_time,
            })
        }

        return fields
    }

    static parseMessageEvent(topic: string, payload: any): StructuredEventField[] {
        if (!payload || !Array.isArray(payload) || payload.length === 0) {
            return []
        }

        const firstItem = payload[0]

        switch (topic) {
            case 'location_updates':
                return this.parseLocationUpdate(firstItem as LocationUpdatePayload)
            case 'location_updates:geojson':
                return this.parseLocationUpdateGeoJSON(firstItem as GeoJSONPayload)
            case 'trackable_motions':
                return this.parseTrackableMotion(firstItem as TrackableMotionPayload)
            case 'fence_events':
                return this.parseFenceEvent(firstItem as FenceEventPayload)
            case 'fence_events:geojson':
                return this.parseFenceEventGeoJSON(firstItem as GeoJSONPayload)
            case 'collision_events':
                return this.parseCollisionEvent(firstItem as CollisionEventPayload)
            default:
                return []
        }
    }
}
