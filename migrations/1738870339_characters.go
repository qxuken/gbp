package migrations

import (
	"ganigeorgiev.com/pocketbase/pocketbase/core"
	m "ganigeorgiev.com/pocketbase/pocketbase/migrations"
	"ganigeorgiev.com/pocketbase/pocketbase/tools/types"
	"github.com/qxuken/gbp/internals/models"
)

func init() {
	m.Register(func(app core.App) error {
		elements, err := app.FindCollectionByNameOrId(models.ELEMENTS_COLLECTION_NAME)
		if err != nil {
			return err
		}
		weaponTypes, err := app.FindCollectionByNameOrId(models.WEAPON_TYPES_COLLECTION_NAME)
		if err != nil {
			return err
		}
		specials, err := app.FindCollectionByNameOrId(models.SPECIALS_COLLECTION_NAME)
		if err != nil {
			return err
		}
		collection := core.NewBaseCollection(models.CHARACTERS_COLLECTION_NAME)
		collection.Fields.Add(&core.TextField{
			Name:     "name",
			Required: true,
		})
		collection.Fields.Add(&core.FileField{
			Name:      "icon",
			Required:  true,
			MimeTypes: []string{"image/png", "image/webp"},
			MaxSelect: 1,
		})
		collection.Fields.Add(&core.RelationField{
			Name:         "element",
			Required:     false,
			CollectionId: elements.Id,
			MaxSelect:    1,
		})
		collection.Fields.Add(&core.RelationField{
			Name:         "weaponType",
			Required:     true,
			CollectionId: weaponTypes.Id,
			MaxSelect:    1,
		})
		collection.Fields.Add(&core.RelationField{
			Name:         "special",
			Required:     true,
			CollectionId: specials.Id,
			MaxSelect:    1,
		})
		collection.Fields.Add(&core.NumberField{
			Name:     "rarity",
			Required: true,
			OnlyInt:  true,
			Min:      types.Pointer(float64(4)),
			Max:      types.Pointer(float64(5)),
		})
		collection.ListRule = types.Pointer("")
		collection.ViewRule = types.Pointer("")
		return app.Save(collection)
	}, func(app core.App) error {
		collection, err := app.FindCollectionByNameOrId(models.CHARACTERS_COLLECTION_NAME)
		if err != nil {
			return err
		}
		return app.Delete(collection)
	})
}
