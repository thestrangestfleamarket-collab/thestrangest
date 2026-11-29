// Entry points for running the engine in a browser as a headless simulation (Emscripten).
// JavaScript steps the game and reads the same state the Remastered client reads through the
// DLL interface; struct layouts are published by td_layout() so nothing is hard coded on the
// JavaScript side.
#ifdef __EMSCRIPTEN__
#include <emscripten.h>
#include <stddef.h>
#include <stdio.h>
#include <string.h>
#include <string>

#include "function.h"
#include "dllinterface.h"
#include "common/keyframe.h"
#include "common/drawbuff.h"
#include "common/auduncmp.h"
#include "common/audio.h"
#include "common/iff.h"
#include <map>
#include <vector>

typedef void(__cdecl* CNC_Event_Callback_Type)(const EventCallbackStruct& event);
typedef unsigned long long uint64;

extern "C" {
void CNC_Init(const char* command_line, CNC_Event_Callback_Type event_callback);
void CNC_Config(const CNCRulesDataStruct& rules);
bool CNC_Get_Visible_Page(unsigned char* buffer_in, unsigned int& width, unsigned int& height);
bool CNC_Get_Palette(unsigned char (&palette_in)[256][3]);
bool CNC_Start_Instance_Variation(int scenario_index,
                                  int scenario_variation,
                                  int scenario_direction,
                                  int build_level,
                                  const char* faction,
                                  const char* game_type,
                                  const char* content_directory,
                                  int sabotaged_structure,
                                  const char* override_map_name);
bool CNC_Advance_Instance(uint64 player_id);
bool CNC_Get_Game_State(GameStateRequestEnum state_type,
                        uint64 player_id,
                        unsigned char* buffer_in,
                        unsigned int buffer_size);
void CNC_Handle_Game_Request(GameRequestEnum request_type);
void CNC_Handle_Game_Settings_Request(int health_bar_display_mode, int resource_bar_display_mode);
void CNC_Handle_Input(InputRequestEnum mouse_event,
                      unsigned char special_key_flags,
                      uint64 player_id,
                      int x1,
                      int y1,
                      int x2,
                      int y2);
void CNC_Handle_Structure_Request(StructureRequestEnum request_type, uint64 player_id, int object_id);
void CNC_Handle_Unit_Request(UnitRequestEnum request_type, uint64 player_id);
void CNC_Handle_Sidebar_Request(SidebarRequestEnum request_type,
                                uint64 player_id,
                                int buildable_type,
                                int buildable_id,
                                short cell_x,
                                short cell_y);
void CNC_Handle_SuperWeapon_Request(SuperWeaponRequestEnum request_type,
                                    uint64 player_id,
                                    int buildable_type,
                                    int buildable_id,
                                    int x1,
                                    int y1);
void CNC_Handle_ControlGroup_Request(ControlGroupRequestEnum request_type,
                                     uint64 player_id,
                                     unsigned char control_group_index);
bool CNC_Save_Load(bool save, const char* file_path_and_name, const char* game_type);
void CNC_Set_Difficulty(int difficulty);
}

namespace
{
    const unsigned STATE_SIZE = 12 * 1024 * 1024;
    unsigned char* StateBuffer = nullptr;

    // Events are queued as lines of tab separated text; JavaScript drains them once per step.
    std::string Events;

    void Push(const char* kind, const char* a, int b, int c, int d, int e)
    {
        char line[512];
        snprintf(line, sizeof(line), "%s\t%s\t%d\t%d\t%d\t%d\n", kind, a ? a : "", b, c, d, e);
        if (Events.size() < 256 * 1024) {
            Events += line;
        }
    }

    void __cdecl On_Event(const EventCallbackStruct& ev)
    {
        switch (ev.EventType) {
        case CALLBACK_EVENT_SOUND_EFFECT:
            Push("sfx",
                 ev.SoundEffect.SoundEffectName,
                 ev.SoundEffect.PixelX,
                 ev.SoundEffect.PixelY,
                 ev.SoundEffect.Variation,
                 ev.SoundEffect.SoundEffectContext);
            break;
        case CALLBACK_EVENT_SPEECH:
            Push("speech", ev.Speech.SpeechName, ev.Speech.SpeechIndex, 0, 0, 0);
            break;
        case CALLBACK_EVENT_GAME_OVER:
            Push("over", ev.GameOver.MovieName, ev.GameOver.PlayerWins ? 1 : 0, ev.GameOver.Score, 0, 0);
            break;
        case CALLBACK_EVENT_MOVIE:
            Push("movie", ev.Movie.MovieName, ev.Movie.Theme, ev.Movie.Immediate ? 1 : 0, 0, 0);
            break;
        case CALLBACK_EVENT_MESSAGE:
            Push("message", ev.Message.Message, (int)(ev.Message.TimeoutSeconds * 1000), ev.Message.MessageType, 0, 0);
            break;
        case CALLBACK_EVENT_BRIEFING_SCREEN:
            Push("briefing", "", 0, 0, 0, 0);
            break;
        case CALLBACK_EVENT_CENTER_CAMERA:
            Push("center", "", ev.CenterCamera.CoordX, ev.CenterCamera.CoordY, 0, 0);
            break;
        case CALLBACK_EVENT_PING:
            Push("ping", "", ev.Ping.CoordX, ev.Ping.CoordY, 0, 0);
            break;
        case CALLBACK_EVENT_SPECIAL_WEAPON_TARGETTING:
            Push("target",
                 ev.SpecialWeaponTargetting.Name,
                 ev.SpecialWeaponTargetting.Type,
                 ev.SpecialWeaponTargetting.ID,
                 ev.SpecialWeaponTargetting.WeaponType,
                 0);
            break;
        case CALLBACK_EVENT_UPDATE_MAP_CELL:
            Push("cell", ev.UpdateMapCell.TemplateTypeName, ev.UpdateMapCell.CellX, ev.UpdateMapCell.CellY, 0, 0);
            break;
        case CALLBACK_EVENT_DEBUG_PRINT:
            Push("debug", ev.DebugPrint.PrintString, 0, 0, 0, 0);
            break;
        default:
            break;
        }
    }
} // namespace

#define OFF(S, F) #S "." #F, (int)offsetof(S, F)
#define SIZE(S)   #S, (int)sizeof(S)

extern "C" {

/** Struct sizes and field offsets as "name=value" lines. */
EMSCRIPTEN_KEEPALIVE const char* td_layout(void)
{
    static std::string out;
    out.clear();
    struct
    {
        const char* name;
        int value;
    } table[] = {
        {SIZE(CNCStaticCellStruct)},
        {OFF(CNCStaticCellStruct, IconNumber)},
        {OFF(CNCMapDataStruct, MapCellX)},
        {OFF(CNCMapDataStruct, MapCellY)},
        {OFF(CNCMapDataStruct, MapCellWidth)},
        {OFF(CNCMapDataStruct, MapCellHeight)},
        {OFF(CNCMapDataStruct, OriginalMapCellX)},
        {OFF(CNCMapDataStruct, OriginalMapCellY)},
        {OFF(CNCMapDataStruct, OriginalMapCellWidth)},
        {OFF(CNCMapDataStruct, OriginalMapCellHeight)},
        {OFF(CNCMapDataStruct, Theater)},
        {OFF(CNCMapDataStruct, ScenarioName)},
        {OFF(CNCMapDataStruct, StaticCells)},
        {SIZE(CNCObjectStruct)},
        {OFF(CNCObjectListStruct, Objects)},
        {OFF(CNCObjectStruct, TypeName)},
        {OFF(CNCObjectStruct, AssetName)},
        {OFF(CNCObjectStruct, Type)},
        {OFF(CNCObjectStruct, ID)},
        {OFF(CNCObjectStruct, BaseObjectID)},
        {OFF(CNCObjectStruct, BaseObjectType)},
        {OFF(CNCObjectStruct, PositionX)},
        {OFF(CNCObjectStruct, PositionY)},
        {OFF(CNCObjectStruct, Width)},
        {OFF(CNCObjectStruct, Height)},
        {OFF(CNCObjectStruct, Altitude)},
        {OFF(CNCObjectStruct, SortOrder)},
        {OFF(CNCObjectStruct, Scale)},
        {OFF(CNCObjectStruct, DrawFlags)},
        {OFF(CNCObjectStruct, MaxStrength)},
        {OFF(CNCObjectStruct, Strength)},
        {OFF(CNCObjectStruct, ShapeIndex)},
        {OFF(CNCObjectStruct, CellX)},
        {OFF(CNCObjectStruct, CellY)},
        {OFF(CNCObjectStruct, CenterCoordX)},
        {OFF(CNCObjectStruct, CenterCoordY)},
        {OFF(CNCObjectStruct, DimensionX)},
        {OFF(CNCObjectStruct, DimensionY)},
        {OFF(CNCObjectStruct, Rotation)},
        {OFF(CNCObjectStruct, Owner)},
        {OFF(CNCObjectStruct, RemapColor)},
        {OFF(CNCObjectStruct, SubObject)},
        {OFF(CNCObjectStruct, IsSelectable)},
        {OFF(CNCObjectStruct, IsSelectedMask)},
        {OFF(CNCObjectStruct, IsRepairing)},
        {OFF(CNCObjectStruct, IsTheaterSpecific)},
        {OFF(CNCObjectStruct, FlashingFlags)},
        {OFF(CNCObjectStruct, Cloak)},
        {OFF(CNCObjectStruct, CanRepair)},
        {OFF(CNCObjectStruct, CanDemolish)},
        {OFF(CNCObjectStruct, OccupyList)},
        {OFF(CNCObjectStruct, OccupyListLength)},
        {OFF(CNCObjectStruct, Pips)},
        {OFF(CNCObjectStruct, NumPips)},
        {OFF(CNCObjectStruct, MaxPips)},
        {OFF(CNCObjectStruct, Lines)},
        {OFF(CNCObjectStruct, NumLines)},
        {SIZE(CNCObjectLineStruct)},
        {OFF(CNCObjectStruct, IsFactory)},
        {OFF(CNCObjectStruct, IsPrimaryFactory)},
        {OFF(CNCObjectStruct, IsDeployable)},
        {OFF(CNCObjectStruct, CanMove)},
        {OFF(CNCObjectStruct, CanFire)},
        {OFF(CNCObjectStruct, CanDeploy)},
        {OFF(CNCObjectStruct, CanHarvest)},
        {OFF(CNCObjectStruct, ControlGroup)},
        {OFF(CNCObjectStruct, VisibleFlags)},
        {OFF(CNCObjectStruct, ActionWithSelected)},
        {SIZE(CNCSidebarEntryStruct)},
        {OFF(CNCSidebarEntryStruct, AssetName)},
        {OFF(CNCSidebarEntryStruct, BuildableType)},
        {OFF(CNCSidebarEntryStruct, BuildableID)},
        {OFF(CNCSidebarEntryStruct, Type)},
        {OFF(CNCSidebarEntryStruct, SuperWeaponType)},
        {OFF(CNCSidebarEntryStruct, Cost)},
        {OFF(CNCSidebarEntryStruct, PowerProvided)},
        {OFF(CNCSidebarEntryStruct, BuildTime)},
        {OFF(CNCSidebarEntryStruct, Progress)},
        {OFF(CNCSidebarEntryStruct, PlacementList)},
        {OFF(CNCSidebarEntryStruct, PlacementListLength)},
        {OFF(CNCSidebarEntryStruct, Completed)},
        {OFF(CNCSidebarEntryStruct, Constructing)},
        {OFF(CNCSidebarEntryStruct, ConstructionOnHold)},
        {OFF(CNCSidebarEntryStruct, Busy)},
        {OFF(CNCSidebarStruct, EntryCount)},
        {OFF(CNCSidebarStruct, Credits)},
        {OFF(CNCSidebarStruct, CreditsCounter)},
        {OFF(CNCSidebarStruct, Tiberium)},
        {OFF(CNCSidebarStruct, MaxTiberium)},
        {OFF(CNCSidebarStruct, PowerProduced)},
        {OFF(CNCSidebarStruct, PowerDrained)},
        {OFF(CNCSidebarStruct, MissionTimer)},
        {OFF(CNCSidebarStruct, RepairBtnEnabled)},
        {OFF(CNCSidebarStruct, SellBtnEnabled)},
        {OFF(CNCSidebarStruct, RadarMapActive)},
        {OFF(CNCSidebarStruct, Entries)},
        {SIZE(CNCDynamicMapEntryStruct)},
        {OFF(CNCDynamicMapEntryStruct, AssetName)},
        {OFF(CNCDynamicMapEntryStruct, PositionX)},
        {OFF(CNCDynamicMapEntryStruct, PositionY)},
        {OFF(CNCDynamicMapEntryStruct, Width)},
        {OFF(CNCDynamicMapEntryStruct, Height)},
        {OFF(CNCDynamicMapEntryStruct, Type)},
        {OFF(CNCDynamicMapEntryStruct, Owner)},
        {OFF(CNCDynamicMapEntryStruct, DrawFlags)},
        {OFF(CNCDynamicMapEntryStruct, CellX)},
        {OFF(CNCDynamicMapEntryStruct, CellY)},
        {OFF(CNCDynamicMapEntryStruct, ShapeIndex)},
        {OFF(CNCDynamicMapEntryStruct, IsSmudge)},
        {OFF(CNCDynamicMapEntryStruct, IsOverlay)},
        {OFF(CNCDynamicMapEntryStruct, IsResource)},
        {OFF(CNCDynamicMapEntryStruct, IsSellable)},
        {OFF(CNCDynamicMapEntryStruct, IsTheaterShape)},
        {OFF(CNCDynamicMapEntryStruct, IsFlag)},
        {OFF(CNCDynamicMapStruct, Count)},
        {OFF(CNCDynamicMapStruct, Entries)},
        {SIZE(CNCPlacementCellInfoStruct)},
        {OFF(CNCPlacementInfoStruct, CellInfo)},
        {SIZE(CNCShroudEntryStruct)},
        {OFF(CNCShroudEntryStruct, ShadowIndex)},
        {OFF(CNCShroudEntryStruct, IsVisible)},
        {OFF(CNCShroudEntryStruct, IsMapped)},
        {OFF(CNCShroudStruct, Entries)},
        {OFF(CNCPlayerInfoStruct, House)},
        {OFF(CNCPlayerInfoStruct, ColorIndex)},
        {OFF(CNCPlayerInfoStruct, HomeCellX)},
        {OFF(CNCPlayerInfoStruct, HomeCellY)},
        {OFF(CNCPlayerInfoStruct, IsDefeated)},
        {OFF(CNCPlayerInfoStruct, SelectedID)},
        {OFF(CNCPlayerInfoStruct, SelectedType)},
        {OFF(CNCPlayerInfoStruct, ActionWithSelected)},
        {OFF(CNCPlayerInfoStruct, ActionWithSelectedCount)},
        {OFF(CNCPlayerInfoStruct, ScreenShake)},
    };
    for (auto& t : table) {
        out += t.name;
        out += "=";
        out += std::to_string(t.value);
        out += "\n";
    }
    return out.c_str();
}

EMSCRIPTEN_KEEPALIVE void td_init(const char* command_line)
{
    StateBuffer = new unsigned char[STATE_SIZE];
    CNC_Init(command_line, On_Event);

    CNCRulesDataStruct rules;
    CNCDifficultyDataStruct easy = {1.2f, 1.2f, 1.2f, 0.3f, 0.8f, 0.8f, 0.6f, 0.001f, 0.001f, false, true, true};
    CNCDifficultyDataStruct normal = {1.0f, 1.0f, 1.0f, 1.0f, 1.0f, 1.0f, 1.0f, 0.02f, 0.03f, true, true, true};
    CNCDifficultyDataStruct hard = {0.9f, 0.9f, 0.9f, 1.05f, 1.05f, 1.0f, 1.0f, 0.05f, 0.1f, true, true, true};
    rules.Difficulties[0] = easy;
    rules.Difficulties[1] = normal;
    rules.Difficulties[2] = hard;
    CNC_Config(rules);
}

EMSCRIPTEN_KEEPALIVE int td_start(int scenario,
                                  int variation,
                                  int direction,
                                  int build_level,
                                  const char* faction,
                                  const char* content_directory,
                                  int difficulty)
{
    CNC_Set_Difficulty(difficulty);
    bool ok = CNC_Start_Instance_Variation(scenario,
                                           variation,
                                           direction,
                                           build_level,
                                           faction,
                                           "GAME_NORMAL",
                                           content_directory,
                                           -1,
                                           "");
    if (ok) {
        CNC_Handle_Game_Request(INPUT_GAME_LOADING_DONE);
    }
    return ok ? 1 : 0;
}

EMSCRIPTEN_KEEPALIVE int td_advance(void)
{
    return CNC_Advance_Instance(0) ? 1 : 0;
}

/** Fills the shared buffer with one kind of game state. Returns its address, or 0. */
EMSCRIPTEN_KEEPALIVE unsigned char* td_state(int type)
{
    if (!StateBuffer) {
        return nullptr;
    }
    return CNC_Get_Game_State((GameStateRequestEnum)type, 0, StateBuffer, STATE_SIZE) ? StateBuffer : nullptr;
}

EMSCRIPTEN_KEEPALIVE const char* td_events(void)
{
    static std::string out;
    out.swap(Events);
    Events.clear();
    return out.c_str();
}

EMSCRIPTEN_KEEPALIVE unsigned char* td_palette(void)
{
    static unsigned char pal[256][3];
    CNC_Get_Palette(pal);
    return &pal[0][0];
}

/** The engine's own drawing of the tactical view, 8 bit, for checking against. */
EMSCRIPTEN_KEEPALIVE unsigned char* td_page(int* width, int* height)
{
    unsigned int w = 0, h = 0;
    if (!StateBuffer || !CNC_Get_Visible_Page(StateBuffer, w, h)) {
        return nullptr;
    }
    *width = (int)w;
    *height = (int)h;
    return StateBuffer;
}

EMSCRIPTEN_KEEPALIVE void td_input(int event, int keys, int x1, int y1, int x2, int y2)
{
    CNC_Handle_Input((InputRequestEnum)event, (unsigned char)keys, 0, x1, y1, x2, y2);
}

EMSCRIPTEN_KEEPALIVE void td_sidebar(int request, int buildable_type, int buildable_id, int cell_x, int cell_y)
{
    CNC_Handle_Sidebar_Request((SidebarRequestEnum)request, 0, buildable_type, buildable_id, (short)cell_x, (short)cell_y);
}

EMSCRIPTEN_KEEPALIVE void td_structure(int request, int object_id)
{
    CNC_Handle_Structure_Request((StructureRequestEnum)request, 0, object_id);
}

EMSCRIPTEN_KEEPALIVE void td_unit(int request)
{
    CNC_Handle_Unit_Request((UnitRequestEnum)request, 0);
}

EMSCRIPTEN_KEEPALIVE void td_superweapon(int buildable_type, int buildable_id, int x, int y)
{
    CNC_Handle_SuperWeapon_Request(SUPERWEAPON_REQUEST_PLACE_SUPER_WEAPON, 0, buildable_type, buildable_id, x, y);
}

EMSCRIPTEN_KEEPALIVE void td_group(int request, int index)
{
    CNC_Handle_ControlGroup_Request((ControlGroupRequestEnum)request, 0, (unsigned char)index);
}

EMSCRIPTEN_KEEPALIVE int td_save_load(int save, const char* path)
{
    return CNC_Save_Load(save != 0, path, "GAME_NORMAL") ? 1 : 0;
}

EMSCRIPTEN_KEEPALIVE void td_request(int request)
{
    CNC_Handle_Game_Request((GameRequestEnum)request);
}

} // extern "C"

namespace
{
    std::map<std::string, void*> FileCache;

    /** A whole file from the mix archives (or loose), kept for the life of the page. */
    void* Whole_File(const char* name, int* size = nullptr)
    {
        auto it = FileCache.find(name);
        void* data = nullptr;
        if (it != FileCache.end()) {
            data = it->second;
        } else {
            CCFileClass file(name);
            if (file.Is_Available()) {
                data = Load_Alloc_Data(file);
            }
            FileCache[name] = data;
        }
        if (size && data) {
            CCFileClass file(name);
            *size = file.Size();
        }
        return data;
    }

    std::vector<unsigned char> Scratch;
} // namespace

extern "C" {

/**
** Decodes one frame of a shape file to 8 bit pixels. `theater` picks the file with the current
** theater's extension instead of .SHP. info = {width, height, frames}. Returns 0 if not found.
*/
EMSCRIPTEN_KEEPALIVE unsigned char* td_shape(const char* asset, int frame, int theater, int* info)
{
    char name[40];
    void* data = nullptr;
    if (theater) {
        snprintf(name, sizeof(name), "%s.%s", asset, Theaters[Map.Theater].Suffix);
        data = Whole_File(name);
    }
    if (!data) {
        snprintf(name, sizeof(name), "%s.SHP", asset);
        data = Whole_File(name);
    }
    if (!data && !theater) {
        snprintf(name, sizeof(name), "%s.%s", asset, Theaters[Map.Theater].Suffix);
        data = Whole_File(name);
    }
    if (!data) {
        return nullptr;
    }
    int w = Get_Build_Frame_Width(data), h = Get_Build_Frame_Height(data), n = Get_Build_Frame_Count(data);
    info[0] = w;
    info[1] = h;
    info[2] = n;
    if (frame < 0 || frame >= n || w <= 0 || h <= 0) {
        return nullptr;
    }
    Scratch.assign((size_t)w * h + 4096, 0);
    unsigned int big = UseBigShapeBuffer;
    UseBigShapeBuffer = 0;
    uintptr_t got = Build_Frame(data, (unsigned short)frame, Scratch.data());
    UseBigShapeBuffer = big;
    return got ? Scratch.data() : nullptr;
}

/** The ground of the whole map (templates only), 8 bit, 24 pixels a cell. info = {width, height}. */
EMSCRIPTEN_KEEPALIVE unsigned char* td_ground(int* info)
{
    int cw = Map.MapCellWidth, ch = Map.MapCellHeight;
    int w = cw * CELL_PIXEL_W, h = ch * CELL_PIXEL_H;
    info[0] = w;
    info[1] = h;
    if (w <= 0 || h <= 0) {
        return nullptr;
    }
    static GraphicBufferClass* page = nullptr;
    if (!page || page->Get_Width() != w || page->Get_Height() != h) {
        delete page;
        page = new GraphicBufferClass(w, h, (void*)NULL);
    }
    page->Clear();
    for (int y = 0; y < ch; y++) {
        for (int x = 0; x < cw; x++) {
            CellClass* cell = &Map[XY_Cell(Map.MapCellX + x, Map.MapCellY + y)];
            const TemplateTypeClass* type;
            int icon;
            if (cell->TType != TEMPLATE_NONE && cell->TType != 255) {
                type = &TemplateTypeClass::As_Reference(cell->TType);
                icon = cell->TIcon;
            } else {
                type = &TemplateTypeClass::As_Reference(TEMPLATE_CLEAR1);
                icon = cell->Clear_Icon();
            }
            if (type->Get_Image_Data()) {
                Buffer_Draw_Stamp_Clip(page, type->Get_Image_Data(), icon, x * CELL_PIXEL_W, y * CELL_PIXEL_H, NULL, 0, 0, w, h);
            }
        }
    }
    return (unsigned char*)page->Get_Buffer();
}

/** A house's 256 entry colour remap table, or 0 when it has none. */
EMSCRIPTEN_KEEPALIVE const unsigned char* td_remap(int house)
{
    for (int i = 0; i < Houses.Count(); ++i) {
        HouseClass* h = Houses.Ptr(i);
        if (h && h->Class->House == house) {
            return h->Remap_Table(false, true);
        }
    }
    return nullptr;
}

/**
** Decodes a sound file to 16 bit mono samples. info = {sample count, rate}.
*/
EMSCRIPTEN_KEEPALIVE short* td_sound(const char* file, int* info)
{
    static std::vector<short> pcm;
    static const int index_adjust[8] = {-1, -1, -1, -1, 2, 4, 6, 8};
    static const int steps[89] = {7,     8,     9,     10,    11,    12,    13,    14,    16,    17,    19,   21,    23,
                                  25,    28,    31,    34,    37,    41,    45,    50,    55,    60,    66,   73,    80,
                                  88,    97,    107,   118,   130,   143,   157,   173,   190,   209,   230,  253,   279,
                                  307,   337,   371,   408,   449,   494,   544,   598,   658,   724,   796,  876,   963,
                                  1060,  1166,  1282,  1411,  1552,  1707,  1878,  2066,  2272,  2499,  2749, 3024,  3327,
                                  3660,  4026,  4428,  4871,  5358,  5894,  6484,  7132,  7845,  8630,  9493, 10442, 11487,
                                  12635, 13899, 15289, 16818, 18500, 20350, 22385, 24623, 27086, 29794, 32767};
    int size = 0;
    unsigned char* data = (unsigned char*)Whole_File(file, &size);
    info[0] = 0;
    info[1] = 22050;
    if (!data || size < (int)sizeof(AUDHeaderType)) {
        return nullptr;
    }
    AUDHeaderType head;
    memcpy(&head, data, sizeof(head));
    info[1] = head.Rate;
    bool wide = (head.Flags & 2) != 0;
    bool stereo = (head.Flags & 1) != 0;
    pcm.clear();
    pcm.reserve(head.UncompSize);
    const unsigned char* p = data + sizeof(head);
    const unsigned char* end = data + size;
    int predictor = 0, step_index = 0;
    std::vector<unsigned char> chunk;
    while (p + 8 <= end) {
        unsigned short csize = p[0] | (p[1] << 8);
        unsigned short usize = p[2] | (p[3] << 8);
        unsigned int magic = p[4] | (p[5] << 8) | (p[6] << 16) | ((unsigned)p[7] << 24);
        p += 8;
        if (magic != 0x0000DEAF || p + csize > end) {
            break;
        }
        if (head.Compression == 99) {
            for (int i = 0; i < csize; i++) {
                for (int half = 0; half < 2; half++) {
                    int code = half ? (p[i] >> 4) : (p[i] & 15);
                    int step = steps[step_index];
                    int diff = step >> 3;
                    if (code & 1) diff += step >> 2;
                    if (code & 2) diff += step >> 1;
                    if (code & 4) diff += step;
                    predictor += (code & 8) ? -diff : diff;
                    if (predictor > 32767) predictor = 32767;
                    if (predictor < -32768) predictor = -32768;
                    step_index += index_adjust[code & 7];
                    if (step_index < 0) step_index = 0;
                    if (step_index > 88) step_index = 88;
                    pcm.push_back((short)predictor);
                }
            }
        } else {
            chunk.assign(usize + 64, 0);
            if (csize == usize) {
                memcpy(chunk.data(), p, usize);
            } else {
                Audio_Unzap((void*)p, chunk.data(), (short)usize);
            }
            if (wide) {
                for (int i = 0; i + 1 < usize; i += 2) {
                    pcm.push_back((short)(chunk[i] | (chunk[i + 1] << 8)));
                }
            } else {
                for (int i = 0; i < usize; i++) {
                    pcm.push_back((short)((chunk[i] - 128) << 8));
                }
            }
        }
        p += csize;
    }
    if (stereo) {
        size_t n = pcm.size() / 2;
        for (size_t i = 0; i < n; i++) {
            pcm[i] = (short)((pcm[i * 2] + pcm[i * 2 + 1]) / 2);
        }
        pcm.resize(n);
    }
    info[0] = (int)pcm.size();
    return pcm.data();
}

/** What kind of ground each cell of the map is (LandType), a byte a cell. info = {width, height}. */
EMSCRIPTEN_KEEPALIVE unsigned char* td_land(int* info)
{
    int cw = Map.MapCellWidth, ch = Map.MapCellHeight;
    info[0] = cw;
    info[1] = ch;
    Scratch.assign((size_t)cw * ch + 16, 0);
    for (int y = 0; y < ch; y++) {
        for (int x = 0; x < cw; x++) {
            Scratch[y * cw + x] = (unsigned char)Map[XY_Cell(Map.MapCellX + x, Map.MapCellY + y)].Land_Type();
        }
    }
    return Scratch.data();
}

/**
** What the object list leaves out, for drawing things as bodies and not as pictures. Call straight
** after td_state(GAME_STATE_LAYERS): four ints an entry of that list, in its order:
** facing (0..255, 0 north, clockwise), turret facing (-1 with no turret), what an infantryman is
** doing (DoType, else -1), 1 if it is moving.
*/
EMSCRIPTEN_KEEPALIVE int* td_poses(void)
{
    static std::vector<int> out;
    CNCObjectListStruct* list = (CNCObjectListStruct*)StateBuffer;
    out.assign((size_t)list->Count * 4 + 4, -1);
    for (int i = 0; i < list->Count; i++) {
        ObjectClass* obj = (ObjectClass*)list->Objects[i].CNCInternalObjectPointer;
        int* o = &out[(size_t)i * 4];
        o[0] = 0;
        o[3] = 0;
        if (!obj || !obj->IsActive || !obj->Is_Techno()) {
            continue;
        }
        TechnoClass* t = (TechnoClass*)obj;
        o[0] = (int)(unsigned char)t->PrimaryFacing.Current();
        RTTIType what = obj->What_Am_I();
        if (what == RTTI_UNIT) {
            UnitClass* u = (UnitClass*)obj;
            if (u->Class->IsTurretEquipped) {
                o[1] = (int)(unsigned char)u->SecondaryFacing.Current();
            }
            o[3] = u->IsDriving ? 1 : 0;
        } else if (what == RTTI_INFANTRY) {
            InfantryClass* inf = (InfantryClass*)obj;
            o[2] = (int)inf->Doing;
            o[3] = inf->IsDriving ? 1 : 0;
        } else if (what == RTTI_AIRCRAFT) {
            AircraftClass* a = (AircraftClass*)obj;
            o[1] = a->Altitude;
            o[3] = 1;
        } else if (what == RTTI_BUILDING) {
            BuildingClass* b = (BuildingClass*)obj;
            if (b->Class->IsTurretEquipped) {
                o[1] = o[0];
            }
        }
    }
    return out.data();
}

/** The mission's briefing as the scenario file gives it. */
EMSCRIPTEN_KEEPALIVE const char* td_briefing(void)
{
    return Scen.BriefingText;
}

/** Bytes of any file in the archives. info = {size}. */
EMSCRIPTEN_KEEPALIVE unsigned char* td_file(const char* name, int* info)
{
    int size = 0;
    unsigned char* data = (unsigned char*)Whole_File(name, &size);
    info[0] = data ? size : 0;
    return data;
}

} // extern "C"
#endif
