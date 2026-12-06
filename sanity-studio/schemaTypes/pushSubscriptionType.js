import { defineField, defineType } from 'sanity'

export const pushSubscriptionType = defineType({
  name: 'pushSubscription',
  title: 'Suscripciones Push',
  type: 'document',
  fields: [
    defineField({
      name: 'endpoint',
      title: 'Endpoint',
      type: 'string',
      validation: (Rule) => Rule.required(),
    }),
    defineField({
      name: 'subscriptionJson',
      title: 'Datos de Suscripción (JSON)',
      type: 'text',
      readOnly: true,
    }),
  ],
})

