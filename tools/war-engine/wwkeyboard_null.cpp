// Keyboard with no system behind it, for the headless engine build that is driven through
// the DLL interface (Emscripten).
#include "wwkeyboard.h"

class WWKeyboardClassNull : public WWKeyboardClass
{
public:
    virtual void Fill_Buffer_From_System(void)
    {
    }
    virtual KeyASCIIType To_ASCII(unsigned short)
    {
        return KA_NONE;
    }
};

WWKeyboardClass* CreateWWKeyboardClass(void)
{
    return new WWKeyboardClassNull;
}
